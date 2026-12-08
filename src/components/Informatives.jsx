import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, FilePlus2, Info, LockKeyhole, Pencil, Plus, Send, ShieldCheck, Upload, X } from 'lucide-react';
import Modal from './Modal.jsx';
import { api as request } from '../lib/api.js';

const statuses = ['Rascunho', 'Agendado', 'Publicado', 'Encerrado', 'Retirado'];
const audiences = ['Somente alunos', 'Alunos e professores'];
const notifications = ['Nenhuma', 'E-mail', 'WhatsApp', 'Ambos'];
const emptyForm = () => ({ title: '', description: '', category: '', eventDate: '', eventTime: '', location: '', room: '', floor: '', audience: 'Somente alunos', notification: 'Nenhuma', publishStart: '', publishEnd: '', seats: 'Ilimitadas', capacity: '', registrationLink: '', bannerData: '', bannerName: '', status: 'Rascunho' });
const localDateTime = () => {
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  return parts.replace(' ', 'T');
};
const formatDate = (value) => value ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value.length === 10 ? `${value}T12:00:00-03:00` : `${value}:00-03:00`)) : 'Sem data definida';
const formatMoment = (value) => value ? `${formatDate(value)}, ${value.slice(11, 16)}` : 'Até encerramento manual';
const futureStart = (value) => Boolean(value) && value > localDateTime();
const safeRegistrationLink = (value) => {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
};

function ChoiceGroup({ title, value, options, descriptions, onChange, className = '' }) {
  return <fieldset className={`informative-choice-group ${className}`}><legend>{title}</legend><div>{options.map((option, index) => <label className={value === option ? 'selected' : ''} key={option}>
    <input type="radio" name={title} value={option} checked={value === option} onChange={() => onChange(option)} />
    <strong>{option}</strong><span>{descriptions[index]}</span>
  </label>)}</div></fieldset>;
}

function StatusBadge({ value }) { return <span className={`informative-status status-${value.toLocaleLowerCase('pt-BR')}`}>{value}</span>; }

export default function Informatives({ canEdit: canEditRequested = false, profile = '' }) {
  const isExternal = ['Aluno', 'Professor', 'Coordenador'].includes(profile);
  const canEdit = canEditRequested && !isExternal;
  const canSeeHistory = !isExternal;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [view, setView] = useState('list');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [audience, setAudience] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  const formRef = useRef(null);
  const fileRef = useRef(null);
  const bannerVersion = useRef(0);

  const refresh = async (signal) => {
    const data = await request('/api/informatives', { signal });
    setItems(data); setLoadError('');
  };
  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal).catch((error) => { if (!controller.signal.aborted) setLoadError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [view]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const startEditor = (item = null) => {
    if (!canEdit) return;
    bannerVersion.current++;
    setEditingId(item?.id || ''); setForm({ ...emptyForm(), ...item }); setMessage(''); setView(item ? 'edit' : 'create');
  };
  const showPreview = (item = null) => {
    if (item) { setEditingId(item.id); setForm({ ...emptyForm(), ...item }); }
    setView('preview');
  };
  const showHistory = async (item) => {
    if (!canSeeHistory) return;
    setSelected(item); setHistory(item.history || []); setView('history');
    try { setHistory(await request(`/api/informatives/${item.id}/history`)); }
    catch (error) { setMessage(error.message); }
  };
  const save = async (nextStatus) => {
    if (busy || !canEdit) return;
    if (formRef.current && !formRef.current.reportValidity()) return;
    if (!form.title.trim()) { setMessage('Informe o título do informativo.'); return; }
    if (nextStatus !== 'Rascunho' && (!form.description.trim() || !form.publishStart)) { setMessage('Informe a descrição e o início da publicação.'); return; }
    setBusy(true);
    let saved = false;
    try {
      await request(editingId ? `/api/informatives/${editingId}` : '/api/informatives', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify({ ...form, status: nextStatus }) });
      saved = true; setView('list'); await refresh();
      setMessage(`${nextStatus === 'Rascunho' ? 'Rascunho salvo' : nextStatus === 'Agendado' ? 'Agendamento registrado' : 'Informativo salvo'} neste ambiente. Nenhuma notificação foi enviada.`);
    } catch (error) { setMessage(saved ? 'Informativo salvo. Não foi possível atualizar a lista; tente recarregar os dados.' : error.message); }
    finally { setBusy(false); }
  };
  const changeStatus = async (item, nextStatus) => {
    if (busy || !canEdit) return;
    setBusy(true);
    try {
      await request(`/api/informatives/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
      await refresh(); setMessage(`Situação atualizada para ${nextStatus.toLocaleLowerCase('pt-BR')}. Nenhuma notificação foi enviada.`);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  const readBanner = (file) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) { setMessage('Escolha uma imagem PNG ou JPG de até 5 MB.'); return; }
    const version = ++bannerVersion.current;
    const reader = new FileReader();
    reader.onload = () => { if (version === bannerVersion.current) setForm((current) => ({ ...current, bannerData: String(reader.result), bannerName: file.name })); };
    reader.onerror = () => setMessage('Não foi possível ler a imagem. Tente outro arquivo.');
    reader.readAsDataURL(file);
  };
  const removeBanner = () => { bannerVersion.current++; setForm((current) => ({ ...current, bannerData: '', bannerName: '' })); if (fileRef.current) fileRef.current.value = ''; };
  const filtered = items.filter((item) => (!query.trim() || `${item.title} ${item.category}`.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'))) && (!status || item.status === status) && (!audience || item.audience === audience));
  const isEditor = view === 'create' || view === 'edit';
  const isEditing = Boolean(editingId);
  const heading = ({ list: canEdit ? 'Gerenciar informativos' : 'Informativos', create: 'Criar informativo', edit: 'Editar informativo', preview: isExternal ? 'Informativo' : 'Pré-visualização do informativo', history: 'Histórico do informativo' })[view];
  const publicationChoices = <>
    <ChoiceGroup title="Público-alvo" value={form.audience} options={audiences} descriptions={['Destinado exclusivamente a estudantes.', 'Inclui alunos e professores.']} onChange={(value) => update('audience', value)} />
    <ChoiceGroup title="Notificações" value={form.notification} options={notifications} descriptions={['Sem envio automático.', 'Somente para usuários cadastrados.', 'Usuários com contato válido.', 'E-mail e WhatsApp.']} onChange={(value) => update('notification', value)} className={isEditing ? 'four-choices' : ''} />
    <p className="informative-hint">Público cadastrado e contato válido. Sem integração ou envio real; editar não reenvia notificações automaticamente.</p>
  </>;
  const publicationDates = <div className="informative-date-fields"><h3>Período de publicação</h3><label className="field">Exibir a partir de *<input type="datetime-local" value={form.publishStart} onChange={(event) => update('publishStart', event.target.value)} /></label><label className="field">Exibir até (opcional)<input type="datetime-local" min={form.publishStart || undefined} value={form.publishEnd} onChange={(event) => update('publishEnd', event.target.value)} /></label><p className="informative-hint">Período independente do evento. Sem data final, a exibição termina por encerramento manual.</p></div>;

  return <div className="informatives-page">
    {!isExternal && (view === 'preview' || view === 'history') && <div className="informative-breadcrumb">Informativos <span>/</span> {view === 'history' ? 'Gerenciar publicações' : 'Editar informativo'} <span>/</span> {view === 'history' ? 'Histórico' : 'Pré-visualização'}</div>}
    <div className="informative-heading"><div><h1>{heading}</h1>{view === 'preview' && !isExternal && <p>Confira o conteúdo e as configurações antes de publicar.</p>}{view === 'history' && <p>Ações, responsáveis e opções de notificação.</p>}</div>{view === 'list' ? canEdit && <button className="button primary" onClick={() => startEditor()}><Plus size={16} />Criar informativo</button> : !isExternal && (view === 'preview' || view === 'history') && <span className="informative-access"><LockKeyhole size={16} />Administração NAE</span>}</div>
    {loadError && <div className="data-error" role="alert"><span>{loadError}</span><button className="button outline" onClick={() => refresh().catch((error) => setLoadError(error.message))}>Tentar novamente</button></div>}

    {view === 'list' && <>
      {!isExternal && <div className="informative-status-tabs">{statuses.map((option) => <button className={`button outline ${status === option ? 'selected' : ''}`} aria-pressed={status === option} key={option} onClick={() => setStatus(status === option ? '' : option)}>{option}</button>)}</div>}
      <div className="informative-list-filters"><label className="field">Buscar publicação<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar por título ou categoria" /></label>{!isExternal && <><label className="field">Situação<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todas as publicações</option>{statuses.map((option) => <option key={option}>{option}</option>)}</select></label><label className="field">Público<select value={audience} onChange={(event) => setAudience(event.target.value)}><option value="">Todos os públicos</option>{audiences.map((option) => <option key={option}>{option}</option>)}</select></label></>}</div>
      <p className="informative-hint informative-list-count">{isExternal ? 'Publicações disponíveis para sua conta.' : `${filtered.length} publicações registradas. Canal escolhido não comprova envio.`}</p>
      {loading ? <p role="status">Carregando informativos…</p> : filtered.length ? <div className="informative-list">{filtered.map((item) => <article className="panel informative-card" key={item.id}>
        <div className="informative-card-heading"><h2>{item.title}</h2><StatusBadge value={item.status} /></div>
        <div className="informative-card-meta"><span>{item.category || 'Informativo'} • {item.eventDate ? `${formatDate(item.eventDate)}${item.eventTime ? ` • ${item.eventTime}` : ''}` : 'evento sem data definida'}</span>{!isExternal && <span>Público: {item.audience} • {item.notification === 'Nenhuma' ? 'Notificação: Nenhuma' : `Canal: ${item.notification} • Sem integração`}</span>}</div>
        <p className="informative-hint">Período: {formatMoment(item.publishStart)} → {formatMoment(item.publishEnd)}</p>
        <div className="informative-card-actions">{canEdit && <button className="button outline" onClick={() => startEditor(item)}>Editar</button>}<button className="button outline" onClick={() => showPreview(item)}>{isExternal ? 'Ler informativo' : 'Pré-visualizar'}</button>{canSeeHistory && <button className="button outline" onClick={() => showHistory(item)}>Histórico</button>}
          {canEdit && item.status === 'Publicado' && <><button className="button outline" disabled={busy} onClick={() => changeStatus(item, 'Encerrado')}>Encerrar</button><button className="button outline" disabled={busy} onClick={() => changeStatus(item, 'Retirado')}>Retirar publicação</button></>}
          {canEdit && item.status === 'Agendado' && <><button className="button outline" disabled={busy || futureStart(item.publishStart)} onClick={() => changeStatus(item, 'Publicado')}>Publicar agora</button><button className="button outline" disabled={busy} onClick={() => changeStatus(item, 'Rascunho')}>Cancelar agendamento</button></>}
          {canEdit && item.status === 'Rascunho' && <button className="button outline" disabled={busy || !item.description || !item.publishStart || futureStart(item.publishStart)} onClick={() => changeStatus(item, 'Publicado')}>Publicar rascunho</button>}
          {canEdit && ['Encerrado', 'Retirado'].includes(item.status) && <button className="button outline" onClick={() => startEditor({ ...item, status: 'Rascunho', publishStart: localDateTime(), publishEnd: '' })}>Publicar novamente</button>}
        </div>
      </article>)}</div> : <div className="panel informative-empty"><Info size={24} /><h2>{isExternal ? 'Sem publicações disponíveis para sua conta' : 'Nenhum informativo encontrado'}</h2><p>{isExternal ? 'São exibidas as publicações autorizadas para seu público e dentro do período de publicação.' : canEdit ? 'Ajuste os filtros ou crie uma publicação.' : 'Ajuste os filtros para consultar as publicações disponíveis.'}</p><button className="button outline" onClick={() => { setQuery(''); setStatus(''); setAudience(''); }}>Limpar filtros</button></div>}
    </>}

    {(isEditor || view === 'preview') && <div className="informative-editor-tabs">{canEdit && <button className={`button ${isEditor ? 'primary' : 'outline'}`} onClick={() => startEditor()}>Criar informativo</button>}<button className="button outline" onClick={() => setView('list')}>{isExternal ? 'Voltar aos informativos' : 'Gerenciar publicações'}</button></div>}
    {isEditor && <form ref={formRef} className={`informative-editor ${isEditing ? 'is-editing' : ''}`} onSubmit={(event) => { event.preventDefault(); save(form.status); }}>
      <section className="panel informative-fields"><h2>Sobre a publicação</h2>
        <label className="field">Título *<input required maxLength={180} value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Digite o título do informativo" /></label>
        <label className="field">Descrição *<textarea rows={isEditing ? 4 : 5} maxLength={5000} value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Descreva o evento, a campanha ou a atividade." /></label>
        <div className={isEditing ? '' : 'informative-fields-three'}><label className="field">Categoria<select value={form.category} onChange={(event) => update('category', event.target.value)}><option value="">Selecione uma categoria</option>{['Atividade', 'Palestra', 'Campanha', 'Aviso', 'Orientação'].map((category) => <option key={category}>{category}</option>)}</select></label>{!isEditing && <><label className="field">Data<input type="date" value={form.eventDate} onChange={(event) => update('eventDate', event.target.value)} /></label><label className="field">Horário<input type="time" value={form.eventTime} onChange={(event) => update('eventTime', event.target.value)} /></label></>}</div>
        {isEditing && publicationChoices}
        {!isEditing && <div className="informative-location"><h3>Localização</h3><div className="informative-fields-three"><label className="field">Local<input maxLength={300} value={form.location} onChange={(event) => update('location', event.target.value)} placeholder="Espaço ou endereço do encontro" /></label><label className="field">Sala<input maxLength={100} value={form.room} onChange={(event) => update('room', event.target.value)} placeholder="Sala" /></label><label className="field">Andar<input maxLength={100} value={form.floor} onChange={(event) => update('floor', event.target.value)} placeholder="Andar" /></label></div></div>}
        <div className={`informative-banner-editor ${form.bannerData ? 'with-banner' : ''}`}><div className="informative-banner-heading"><div><h3>Banner opcional</h3><p>Imagem opcional para destacar o informativo.</p></div><span>{form.bannerData ? 'Com imagem' : 'Sem imagem'}</span></div>
          <input className="informative-file-input" ref={fileRef} type="file" accept="image/png,image/jpeg" aria-label="Adicionar imagem do banner" onChange={(event) => readBanner(event.target.files?.[0])} />
          {form.bannerData ? <div className="informative-banner-content"><div className="informative-banner-file"><img src={form.bannerData} alt="Prévia do banner do informativo" /><small>{form.bannerName}</small></div><div><strong>Banner adicionado</strong><p>Prévia para revisão antes da publicação.</p><div className="informative-card-actions"><button type="button" className="button outline" onClick={() => fileRef.current.click()}>Substituir</button><button type="button" className="button outline" onClick={removeBanner}>Remover</button></div><p>Remover mantém a publicação sem banner; substituir troca a imagem sem alterar o conteúdo do informativo.</p></div></div> : <div className="informative-banner-content"><button type="button" className="informative-upload-box" onClick={() => fileRef.current.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); readBanner(event.dataTransfer.files?.[0]); }}><span><Upload size={21} /></span><strong>Adicionar imagem</strong><small>PNG ou JPG • até 5 MB</small></button><div><h3>Depois de adicionar</h3><ol><li>Visualize a prévia do banner antes de publicar.</li><li>Substitua a imagem se precisar alterar a capa.</li><li>Remova o arquivo se preferir publicar sem banner.</li></ol></div></div>}
        </div>
        <div className="informative-seats"><h3>Vagas e inscrição</h3>{isEditing ? <ChoiceGroup title="Vagas" value={form.seats} options={['Ilimitadas', 'Limitadas']} descriptions={['Sem limite de participantes.', 'Informe a quantidade.']} onChange={(value) => update('seats', value)} /> : null}<div className={isEditing ? '' : 'informative-fields-two'}>{!isEditing && <label className="field">Vagas<select value={form.seats} onChange={(event) => update('seats', event.target.value)}><option>Ilimitadas</option><option>Limitadas</option></select></label>}<label className="field">Quantidade (se limitadas)<input type="number" min={1} step={1} disabled={form.seats !== 'Limitadas'} required={form.seats === 'Limitadas'} value={form.capacity} onChange={(event) => update('capacity', event.target.value)} placeholder="Informe um número positivo" /></label></div></div>
        {isEditing && <div className="informative-location"><h3>Detalhes do evento</h3><div className="informative-fields-two"><label className="field">Data<input type="date" value={form.eventDate} onChange={(event) => update('eventDate', event.target.value)} /></label><label className="field">Horário<input type="time" value={form.eventTime} onChange={(event) => update('eventTime', event.target.value)} /></label></div><label className="field">Local<input maxLength={300} value={form.location} onChange={(event) => update('location', event.target.value)} /></label><div className="informative-fields-two"><label className="field">Sala<input maxLength={100} value={form.room} onChange={(event) => update('room', event.target.value)} placeholder="Opcional" /></label><label className="field">Andar<input maxLength={100} value={form.floor} onChange={(event) => update('floor', event.target.value)} placeholder="Opcional" /></label></div></div>}
        <label className="field">Link de inscrição externo (opcional)<input type="url" value={form.registrationLink} maxLength={2000} onChange={(event) => update('registrationLink', event.target.value)} placeholder="https://" /></label>
      </section>
      <aside className="panel informative-publication"><h2>Publicação</h2><StatusBadge value={form.status} />{!isEditing && publicationChoices}{publicationDates}<button type="button" className="button outline" onClick={() => setInfoOpen(true)}><Info size={14} />Publicação e notificações</button><p className="informative-hint">Autoria e data/hora ficam no histórico. Nenhuma mensagem é enviada.</p></aside>
      <div className="informative-editor-actions"><button type="button" className="button outline" onClick={() => setView('list')}>Cancelar</button>{isEditing ? <><button type="button" className="button outline" onClick={() => showPreview()}>Pré-visualizar</button><button type="submit" className="button primary" disabled={busy}>Salvar alterações</button>{form.status === 'Publicado' && <><button type="button" className="button outline" disabled={busy} onClick={() => save('Encerrado')}>Encerrar publicação</button><button type="button" className="button outline" disabled={busy} onClick={() => save('Retirado')}>Retirar publicação</button></>}{form.status === 'Rascunho' && <><button type="button" className="button outline" disabled={busy || !futureStart(form.publishStart)} onClick={() => save('Agendado')}>Agendar</button><button type="button" className="button primary" disabled={busy || futureStart(form.publishStart)} onClick={() => save('Publicado')}>Publicar informativo</button></>}</> : <><button type="button" className="button outline" disabled={busy} onClick={() => save('Rascunho')}>Salvar rascunho</button><button type="button" className="button outline" disabled={busy || !futureStart(form.publishStart)} onClick={() => save('Agendado')}>Agendar</button><button type="button" className="button outline" onClick={() => showPreview()}>Pré-visualizar</button><button type="button" className="button primary" disabled={busy || futureStart(form.publishStart)} onClick={() => save('Publicado')}>Publicar informativo</button></>}</div>
    </form>}

    {view === 'preview' && <>
      {!isExternal && <div className="informative-note"><Eye size={20} /><div><strong>Pré-visualização administrativa • conteúdo em revisão</strong><span>Confira como o informativo será apresentado. Nenhuma publicação ou notificação externa é realizada.</span></div></div>}
      <div className={isExternal ? "informative-reading" : "informative-preview-grid"}><section><div className="informative-preview-heading"><h2>{isExternal ? "Publicação" : "Como o aluno verá"}</h2>{!isExternal && <span>Sistema do estudante</span>}</div><article className="panel informative-student-preview">{form.bannerData && <img className="informative-preview-banner" src={form.bannerData} alt="Banner do informativo" />}<span className="informative-category">{(form.category || 'Informativo').toLocaleUpperCase('pt-BR')} DO NAE</span><h2>{form.title || 'Título do informativo'}</h2>{(form.eventDate || form.location) && <p className="informative-event">{form.eventDate ? `${formatDate(form.eventDate)}${form.eventTime ? ` • ${form.eventTime}` : ''}` : 'Evento sem data definida'}<br />{[form.location, form.room && `Sala ${form.room}`, form.floor && `${form.floor}º andar`].filter(Boolean).join(' • ')}</p>}<p>{form.description || 'A descrição da publicação aparecerá aqui.'}</p>{form.seats === 'Limitadas' && <p>Vagas limitadas: {form.capacity || 'quantidade a definir'}</p>}{safeRegistrationLink(form.registrationLink) && <a className="button outline" href={safeRegistrationLink(form.registrationLink)} target="_blank" rel="noreferrer">Link de inscrição</a>}</article>{!isExternal && <p className="informative-hint">Só o conteúdo acima aparece ao aluno. Configurações são administrativas.</p>}</section>
        {!isExternal && <aside className="panel informative-preview-settings"><div><h2>Publicação</h2><StatusBadge value={form.status} /></div><dl><dt>Público</dt><dd>{form.audience}</dd><dt>Canais de notificação</dt><dd>{form.notification}<small>Sem disparo de e-mail ou WhatsApp.</small></dd><dt>Exibir a partir de</dt><dd>{formatMoment(form.publishStart)}</dd><dt>Exibir até</dt><dd>{formatMoment(form.publishEnd)}<small>Brasília (UTC−3) • período de exibição independente do evento.</small></dd><dt>Conteúdo adicional</dt><dd>{form.bannerData ? 'Com banner' : 'Sem banner'} • {form.registrationLink ? 'com link externo' : 'sem link externo'}</dd></dl></aside>}
      </div>
      {canEdit && <section className="panel informative-preview-actions"><h2>{futureStart(form.publishStart) ? 'Pronto para agendar?' : 'Pronto para publicar?'}</h2><p>O conteúdo e as opções serão salvos neste ambiente, sem notificações externas.</p><div><button className="button outline" onClick={() => setView(editingId ? 'edit' : 'create')}><ArrowLeft size={14} />Voltar à edição</button><span /><button className="button outline" disabled={busy} onClick={() => save('Rascunho')}>Salvar rascunho</button><button className="button outline" disabled={busy || futureStart(form.publishStart)} onClick={() => save('Publicado')}>Publicar agora</button><button className="button primary" disabled={busy || !futureStart(form.publishStart)} onClick={() => save('Agendado')}>Agendar</button></div><small>Início futuro: “Publicar agora” indisponível. Para publicar imediatamente, ajuste o início na edição.</small></section>}
    </>}

    {view === 'history' && selected && <>
      <div><button className="button outline" onClick={() => setView('list')}>Voltar às publicações</button></div>
      <div className="informative-note"><Info size={20} /><div><strong>Histórico administrativo • registros locais</strong><span>Ações registradas neste ambiente, com usuário e data. Não há comprovante de envio institucional.</span></div></div>
      <section className="panel informative-history-summary"><div><span className="informative-category">{(selected.category || 'INFORMATIVO').toLocaleUpperCase('pt-BR')} DO NAE</span><h2>{selected.title}</h2></div><StatusBadge value={selected.status} /><div className="informative-history-meta"><span>Público: {selected.audience}</span><span>Notificação: {selected.notification} • sem disparo</span><span>{formatMoment(selected.publishStart)} → {formatMoment(selected.publishEnd)}</span></div></section>
      <section className="panel informative-history-table"><div className="informative-card-heading"><h2>Registros administrativos</h2><span>{history.length} registros locais • mais recentes primeiro</span></div><div className="table-wrap"><table><thead><tr><th>Data e hora</th><th>Ação e alteração</th><th>Responsável</th><th>Notificação</th><th>Resultado</th></tr></thead><tbody>{history.map((event) => { const at = new Date(event.at); const icon = event.action.includes('Edit') ? Pencil : event.action.includes('Cri') ? FilePlus2 : event.action.includes('Public') ? Send : CheckCircle2; const Icon = icon; return <tr key={event.id}><td>{new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(at)}<small>{new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(at)} • UTC−3</small></td><td><div className="informative-history-action"><span><Icon size={18} /></span><div><strong>{event.action}</strong><small>{event.detail}</small></div></div></td><td>{event.responsible}</td><td>{event.notification}<small>Sem disparo</small></td><td><small>{event.result}</small><small>Sem comprovante externo</small></td></tr>; })}</tbody></table></div><p className="informative-hint"><ShieldCheck size={16} />Histórico de alterações registradas neste ambiente.</p></section><button className="button outline informative-history-help" onClick={() => setInfoOpen(true)}><Info size={14} />Histórico e notificações</button>
    </>}
    {infoOpen && <Modal title="Publicação e notificações" onClose={() => setInfoOpen(false)}><div className="informative-help-body"><p>As publicações, os agendamentos e o histórico ficam salvos neste ambiente.</p><p>Os canais selecionados ficam salvos para revisão. Não há envio de e-mail, WhatsApp ou publicação em um portal externo.</p><button className="button primary" onClick={() => setInfoOpen(false)}>Entendi</button></div></Modal>}
    {message && <div className="toast informative-toast" role="status"><CheckCircle2 size={18} /><span>{message}</span><button aria-label="Fechar aviso do informativo" onClick={() => setMessage('')}><X size={16} /></button></div>}
  </div>;
}
