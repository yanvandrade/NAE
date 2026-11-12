import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, CircleHelp, LockKeyhole, Paperclip, Plus, Search, ShieldCheck } from 'lucide-react';
import Modal from './Modal.jsx';
import { HelpButton } from './Help.jsx';

const quickCategories = ['Laudo', 'Atestado', 'Relatório', 'Outros'];
const moreCategories = ['Declaração', 'Parecer', 'Encaminhamento externo', 'Outros'];
const documentTypes = [...new Set([...quickCategories, ...moreCategories])];
const shortDate = (value) => value ? value.split('-').reverse().join('/') : '—';
const moment = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return `${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)} • ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(date)}`;
};
const emptyRecord = (student) => ({ studentName: student.name, enrollment: student.enrollment || '', courseClass: [student.course, student.className].filter(Boolean).join(' • '), title: '', kind: 'Registro interno', documentType: '', origin: '', documentDate: '', receivedDate: '', validity: '', context: '', internalNotes: '', attachmentName: '' });

async function request(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  return data;
}

function recordSubtitle(record) {
  if (record.kind === 'Documento recebido') return `Documento recebido • ${(record.documentType || 'tipo não informado').toLocaleLowerCase('pt-BR')} • ${record.origin || 'emissor não informado'}`;
  return `Registro interno • NAE • ${record.attachmentName ? 'com anexo' : 'sem anexo'}`;
}

function InfoDialog({ title, paragraphs, onClose }) {
  return <Modal title={title} onClose={onClose}><div className="help-dialog">{paragraphs.map(([heading, text]) => <section key={heading}><h3>{heading}</h3><p>{text}</p></section>)}<button type="button" className="button outline" onClick={onClose}>Entendi</button></div></Modal>;
}
const dialogs = {
  authorization: { title: 'Autorização por usuário e finalidade', paragraphs: [['Acesso individual', 'Cada registro exige autorização própria por usuário, ação, finalidade e vigência. O vínculo institucional não concede acesso automático.'], ['Exemplo desta demonstração', 'Usuário NAE 01 pode consultar e editar REG-001 para acompanhamento educacional individual. Não há validação técnica real.']] },
  sharing: { title: 'Compartilhamento com a Coordenação', paragraphs: [['Somente o necessário', 'O encaminhamento leva estudante, turma, motivo e contexto educacional autorizados. Documentos, laudos, CID e observações internas não são copiados.'], ['Responsabilidades', 'O NAE registra e acompanha; a Coordenação define a orientação final. Salvar um registro restrito não compartilha nada automaticamente.']] },
  documents: { title: 'Como registrar documentos externos', paragraphs: [['Registro fiel à fonte', 'Informe o tipo e a origem conforme o documento recebido. Datas e validade desconhecidas podem ficar em branco.'], ['Sem interpretação clínica', 'Não transcreva conteúdo clínico, diagnóstico ou CID. Registre apenas o contexto educacional necessário ao acompanhamento.']] },
};

export default function RestrictedRecords({ student, onBack, onReferrals, notify }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState('');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState('');

  const load = async (signal) => {
    const data = await request(`/api/students/${student.id}/records`, { signal });
    setRecords(data); setError('');
    return data;
  };
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then((data) => { if (data[0]) consult(data[0].id); }).catch((reason) => { if (!controller.signal.aborted) setError(reason.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [student.id]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [Boolean(form)]);

  const consult = (recordId) => {
    setActiveId(recordId);
    request(`/api/records/${recordId}/consult`, { method: 'POST', body: '{}' }).catch(() => {});
  };
  const active = records.find((item) => item.id === activeId) || records[0];
  const shown = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('pt-BR');
    return records.filter((item) => !query || `${item.code} ${item.title} ${item.kind} ${item.documentType} ${item.origin}`.toLocaleLowerCase('pt-BR').includes(query));
  }, [records, search]);
  const received = records.filter((item) => item.kind === 'Documento recebido').length;
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const pickCategory = (category) => setForm((current) => ({ ...current, documentType: current.documentType === category ? '' : category, kind: current.documentType === category ? 'Registro interno' : 'Documento recebido' }));

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!form.studentName.trim()) { setError('Informe o nome do estudante.'); return; }
    const payload = { ...form, title: form.title.trim() || (form.documentType ? `${form.documentType} recebido` : 'Registro de acompanhamento'), kind: form.documentType ? 'Documento recebido' : 'Registro interno' };
    setBusy(true);
    try {
      const saved = await request(form.id ? `/api/records/${form.id}` : `/api/students/${student.id}/records`, { method: form.id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      await load(); setActiveId(saved.id); setForm(null); setError('');
      notify?.(form.id ? `Registro ${saved.code} atualizado. Alteração registrada na Auditoria.` : `Registro ${saved.code} criado. Nenhum compartilhamento automático foi feito.`);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };

  if (form) {
    const filteredCategories = moreCategories.filter((item) => item.toLocaleLowerCase('pt-BR').includes(categoryQuery.trim().toLocaleLowerCase('pt-BR')));
    return <div className="rr-page">
      <header className="rr-heading"><div><h1>{form.id ? `Registros restritos / Editar ${form.code}` : 'Registros restritos / Cadastro manual'}</h1><p>Registros restritos / {form.id ? form.title : 'Novo registro'}</p></div><button type="button" className="button outline" onClick={() => { setForm(null); setError(''); }}><ArrowLeft size={15} />Voltar aos registros</button></header>
      <section className="rr-intro"><HelpButton topic="documentos">Acolhimento sem exigência de documentos</HelpButton><p>O NAE registra o contexto educacional e os documentos recebidos sem exigir diagnóstico, laudo ou cadastro prévio.</p></section>
      <form className="rr-form-grid" onSubmit={submit}>
        <div className="rr-form-main">
          <section className="panel rr-section">
            <h2>Identificação do estudante e contexto educacional</h2>
            <span className="rr-tag">Identificação manual (sem cadastro prévio obrigatório)</span>
            <label className="field">Nome do estudante <span>*</span><input required maxLength="120" value={form.studentName} onChange={(event) => update('studentName', event.target.value)} placeholder="Nome do estudante" /></label>
            <div className="rr-two">
              <label className="field">Matrícula (opcional)<input maxLength="30" value={form.enrollment} onChange={(event) => update('enrollment', event.target.value)} placeholder="Matrícula, se conhecida" /></label>
              <label className="field">Curso / turma (opcional)<input maxLength="120" value={form.courseClass} onChange={(event) => update('courseClass', event.target.value)} placeholder="Curso e turma, se conhecidos" /></label>
            </div>
            <small className="rr-hint">Registre o nome do estudante e, se disponíveis, matrícula, curso e contexto educacional relevante.</small>
          </section>

          <section className="panel rr-section">
            <h2>Documentos recebidos e registro interno</h2>
            <label className="field">Título do registro (opcional)<input maxLength="120" value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Ex.: Acolhimento inicial" /></label>
            <div className="rr-box">
              <strong className="rr-box-title"><Paperclip size={16} />Documento externo recebido</strong>
              <button type="button" className="button outline rr-inline-help" onClick={() => setDialog('documents')}><CircleHelp size={15} />Como registrar documentos externos</button>
              <div className="rr-chips" role="group" aria-label="Categoria do documento">
                {quickCategories.map((category) => <button type="button" key={category} aria-pressed={form.documentType === category} className={form.documentType === category ? 'selected' : ''} onClick={() => pickCategory(category)}>{category}</button>)}
                <button type="button" className={moreCategories.includes(form.documentType) && !quickCategories.includes(form.documentType) ? 'selected' : ''} onClick={() => { setCategoryQuery(''); setCategoryOpen(true); }}>{moreCategories.includes(form.documentType) && !quickCategories.includes(form.documentType) ? form.documentType : 'Mais categorias'}<ChevronDown size={14} /></button>
              </div>
              <div className="rr-two">
                <label className="field">Tipo de documento (opcional)<select value={form.documentType} onChange={(event) => setForm((current) => ({ ...current, documentType: event.target.value, kind: event.target.value ? 'Documento recebido' : 'Registro interno' }))}><option value="">Sem documento • registro interno</option>{documentTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label className="field">Origem do documento (opcional)<input maxLength="160" disabled={!form.documentType} value={form.origin} onChange={(event) => update('origin', event.target.value)} placeholder="Instituição ou profissional emissor" /></label>
                <label className="field">Data do documento (opcional)<input type="date" disabled={!form.documentType} value={form.documentDate} onChange={(event) => update('documentDate', event.target.value)} /></label>
                <label className="field">Data de recebimento (opcional)<input type="date" disabled={!form.documentType} value={form.receivedDate} onChange={(event) => update('receivedDate', event.target.value)} /></label>
              </div>
              <label className="field">Validade expressa no documento (opcional)<input maxLength="120" disabled={!form.documentType} value={form.validity} onChange={(event) => update('validity', event.target.value)} placeholder="Se mencionada no documento" /></label>
              <small className="rr-hint">Tipo, origem, datas ou validade desconhecidos? Deixe os campos em branco.</small>
            </div>
            <div className="rr-box rr-box-plain">
              <strong className="rr-box-title">Contexto e necessidades educacionais</strong>
              <small className="rr-hint">Registre o contexto educacional e as necessidades informadas, sem inferir diagnóstico ou transcrever conteúdo clínico.</small>
            </div>
            <label className="field">Contexto educacional e necessidades informadas<textarea rows="4" maxLength="2000" value={form.context} onChange={(event) => update('context', event.target.value)} placeholder="Relate o contexto educacional, necessidades informadas e a fonte." /></label>
            <label className="field">Observações internas (opcional)<textarea rows="3" maxLength="1500" value={form.internalNotes} onChange={(event) => update('internalNotes', event.target.value)} placeholder="Detalhes complementares para a equipe NAE." /></label>
            <div className="rr-box">
              <strong className="rr-box-title"><Paperclip size={16} />Anexo opcional</strong>
              <div className="rr-attachment"><button type="button" className="button outline" disabled title="Armazenamento de anexos não disponível nesta demonstração">Anexo indisponível</button><span>Nenhum arquivo adicionado.</span></div>
            </div>
            <small className="rr-hint">Sem armazenamento confidencial ou controle técnico de acesso. Não insira dados reais. Anexos indisponíveis nesta demonstração.</small>
          </section>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="rr-actions"><small>* Apenas o nome é obrigatório.<br />Registro pela equipe NAE</small><button type="button" className="button outline" onClick={() => { setForm(null); setError(''); }}>Cancelar</button><button className="button primary" disabled={busy}><Check size={15} />{busy ? 'Salvando…' : form.id ? 'Salvar alterações' : 'Salvar registro'}</button></div>
        </div>
        <aside className="rr-side">
          <section className="panel"><h2>Registro confidencial</h2><p className="rr-lock"><LockKeyhole size={16} />Área restrita do NAE</p><p>Não compartilhe com professores nem copie para encaminhamentos.</p><div className="rr-box"><strong>Acesso previsto por usuário e finalidade</strong><button type="button" className="button outline" onClick={() => setDialog('authorization')}><CircleHelp size={15} />Autorização por usuário e finalidade</button></div></section>
          <section className="panel"><h2>Encaminhamento separado</h2><p>O NAE registra e acompanha; a Coordenação define a orientação final.</p><button type="button" className="button outline" onClick={() => setDialog('sharing')}><CircleHelp size={15} />Compartilhamento com a Coordenação</button><p><strong>Registro sigiloso e encaminhamento não têm compartilhamento automático.</strong></p></section>
        </aside>
      </form>
      {categoryOpen && <Modal title="Mais categorias de documentos" onClose={() => setCategoryOpen(false)}><div className="rr-category-dialog"><label className="field">Pesquisar categoria<input value={categoryQuery} onChange={(event) => setCategoryQuery(event.target.value)} placeholder="Buscar por nome" /></label><div className="rr-category-list">{filteredCategories.map((category) => <button type="button" key={category} className={`button outline ${form.documentType === category ? 'selected' : ''}`} onClick={() => { setForm((current) => ({ ...current, documentType: category, kind: 'Documento recebido' })); setCategoryOpen(false); }}>{category}</button>)}{!filteredCategories.length && <p>Nenhuma categoria encontrada. “Outros” permanece disponível.</p>}</div><small>“Outros” permanece disponível durante a pesquisa.</small></div></Modal>}
      {dialog && <InfoDialog {...dialogs[dialog]} onClose={() => setDialog('')} />}
    </div>;
  }

  return <div className="rr-page">
    <header className="rr-heading"><div><h1>Registros restritos</h1><p>Estudantes / {student.name} / Registros restritos</p></div><div className="rr-heading-actions"><button type="button" className="button outline" onClick={onBack}><ArrowLeft size={15} />Voltar</button><button type="button" className="button primary" onClick={() => { setError(''); setForm(emptyRecord(student)); }}><Plus size={16} />Registro manual</button></div></header>
    <div className="rr-notice">Demonstração com dados fictícios, sem controle real de acesso. Consultas e alterações ficam registradas na Auditoria. Não insira dados reais.</div>
    {error && <div className="data-error" role="alert"><span>{error}</span><button className="button outline" onClick={() => load().catch((reason) => setError(reason.message))}>Tentar novamente</button></div>}
    <div className="rr-grid">
      <div className="rr-main">
        <section className="panel rr-section">
          <div className="rr-panel-head"><div><h2>Registros restritos de {student.name}</h2><p>{student.course} • Matrícula {student.enrollment}</p></div><span className="count-chip">{records.length} {records.length === 1 ? 'item' : 'itens'}</span></div>
          <label className="field rr-search">Buscar registro ou documento<span className="rr-search-input"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por título, tipo ou origem" /></span></label>
          {loading ? <p role="status">Carregando registros…</p> : shown.length ? <div className="table-wrap"><table className="rr-table"><thead><tr><th>Tipo de registro</th><th>Data</th><th>Anexo</th><th>Ação</th></tr></thead><tbody>{shown.map((record) => <tr key={record.id} className={active?.id === record.id ? 'is-active' : ''}><td><strong>{record.title}</strong><small>{recordSubtitle(record)}</small></td><td>{shortDate(record.receivedDate || record.documentDate || record.createdAt)}</td><td>{record.attachmentName || 'Sem anexo'}</td><td>{active?.id === record.id ? <span className="rr-current">Em consulta</span> : <button className="text-action" onClick={() => consult(record.id)}>Consultar</button>}</td></tr>)}</tbody></table></div> : <div className="empty-state"><p>{records.length ? 'Nenhum registro corresponde à busca.' : 'Nenhum registro restrito para este estudante. Use “Registro manual” para criar o primeiro.'}</p></div>}
          <small className="rr-hint">{received} {received === 1 ? 'documento recebido' : 'documentos recebidos'} • {records.length - received} {records.length - received === 1 ? 'registro interno' : 'registros internos'} • autorização específica por registro.</small>
        </section>
        {active && <section className="panel rr-section rr-detail">
          <div className="rr-panel-head"><div><h2>Consulta do {active.kind === 'Documento recebido' ? 'documento recebido' : 'registro interno'} • {active.title}</h2><p>{active.kind} • NAE • {shortDate(active.createdAt)} • {active.code} • {active.attachmentName ? 'com anexo' : 'sem anexo'}</p></div><LockKeyhole size={18} className="rr-lock-icon" /></div>
          <h3>Identificação e contexto do acolhimento</h3>
          <p>{active.studentName}{active.enrollment ? ` • matrícula ${active.enrollment}` : ''}{active.courseClass ? ` • ${active.courseClass}` : ''}</p>
          <p>{active.context || 'Contexto educacional não informado.'}</p>
          <h3>Origem, classificação e contexto do registro</h3>
          <p>{active.kind === 'Documento recebido' ? `Documento recebido: ${active.documentType || 'tipo não informado'} • origem: ${active.origin || 'não informada'}${active.documentDate ? ` • emitido em ${shortDate(active.documentDate)}` : ''}${active.validity ? ` • validade: ${active.validity}` : ''}.` : 'Registro interno do NAE; não é laudo ou diagnóstico. Sem documento externo anexado.'}</p>
          {active.internalNotes && <p>Nota interna: {active.internalNotes}</p>}
          <div className="rr-detail-actions"><button className="button outline" onClick={() => { setError(''); setForm({ ...emptyRecord(student), ...active }); }}>Editar registro</button><span>Sem anexo • conteúdo restrito, separado dos encaminhamentos à Coordenação.</span></div>
        </section>}
        {active && <section className="panel rr-section">
          <h2>Histórico de alterações do registro {active.kind === 'Documento recebido' ? 'recebido' : 'interno'}</h2>
          <div className="table-wrap"><table className="rr-history"><thead><tr><th>Quem</th><th>Quando</th><th>Ação</th></tr></thead><tbody>{(active.history || []).map((item) => <tr key={item.id}><td>{item.user}</td><td>{moment(item.at)}</td><td>{item.text}</td></tr>)}</tbody></table></div>
          <small className="rr-hint">Consultas, recusas e compartilhamentos ficam na Auditoria, com autorização própria.</small>
        </section>}
      </div>
      <aside className="rr-side">
        <section className="panel"><h2>Autorização por usuário e finalidade do NAE</h2><p>Exemplo de autorização fictícia para consulta e edição do registro interno {active?.code || 'REG-001'}.</p><div className="rr-box"><div className="rr-permission-head"><strong>Usuário NAE 01</strong><span className="rr-badge">Autorização fictícia</span></div><p>Escopo: {active?.code || 'REG-001'} ({active?.title?.toLocaleLowerCase('pt-BR') || 'acolhimento inicial'})<br />Ações: consultar e editar<br />Finalidade: acompanhamento educacional individual</p><small>Exemplo fictício, sem autorização real e sem acesso automático a outros registros.</small></div><p>Escopo limitado ao registro consultado. Outros registros internos, documentos recebidos e a Auditoria exigem autorização própria.</p><button type="button" className="button outline wide" onClick={() => setDialog('authorization')}>Revisar autorização</button></section>
        <section className="panel"><h2>Encaminhamentos à Coordenação</h2><p>O NAE acompanha status e histórico; a Coordenação define a orientação final. O compartilhamento não é automático.</p><div className="rr-box"><strong>Somente dados necessários, autorizados e pertinentes ao NAE</strong><button type="button" className="button outline" onClick={() => setDialog('sharing')}><ShieldCheck size={15} />Compartilhamento com a Coordenação</button></div><button type="button" className="button outline wide" onClick={onReferrals}>Ver encaminhamentos</button></section>
        <small className="rr-footnote">NAE educacional • não emite diagnóstico, laudo ou avaliação clínica.</small>
      </aside>
    </div>
    {dialog && <InfoDialog {...dialogs[dialog]} onClose={() => setDialog('')} />}
  </div>;
}
