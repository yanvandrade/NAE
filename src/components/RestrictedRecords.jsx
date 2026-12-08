import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, CircleHelp, Download, LockKeyhole, Paperclip, Plus, Search, X } from 'lucide-react';
import Modal from './Modal.jsx';
import { HelpButton } from './Help.jsx';
import { api as request } from '../lib/api.js';

const documentTypes = ['Laudo', 'Atestado', 'Relatório', 'Declaração', 'Parecer', 'Encaminhamento externo', 'Outros'];
const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg'];
const maxAttachmentSize = 5 * 1024 * 1024;
const shortDate = (value) => value ? value.slice(0, 10).split('-').reverse().join('/') : '—';
const moment = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(date);
};
const fileSize = (value) => value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / (1024 * 1024)).toFixed(1)} MB`;
const emptyRecord = (student) => ({ studentName: student.name, enrollment: student.enrollment || '', courseClass: [student.course, student.className].filter(Boolean).join(' • '), title: '', kind: 'Registro interno', documentType: '', origin: '', documentDate: '', receivedDate: '', validity: '', context: '', internalNotes: '' });

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo. Selecione-o novamente.'));
    reader.readAsDataURL(file);
  });
}

function AuthorizationHelp() {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="button outline" onClick={() => setOpen(true)}><CircleHelp size={15} />Ajuda sobre o acesso</button>{open && <Modal title="Acesso aos registros restritos" onClose={() => setOpen(false)}><div className="help-dialog"><section><h3>Permissões da conta</h3><p>A consulta, a edição e os anexos dependem das permissões concedidas por um administrador. O servidor verifica a sessão e as permissões em cada solicitação. A revogação do acesso encerra as sessões da conta.</p></section><section><h3>Registros separados</h3><p>O conteúdo dos registros e dos anexos permanece nesta área. Salvar não copia documentos ou observações para encaminhamentos à Coordenação.</p></section><section><h3>Histórico</h3><p>Consultas, alterações e ações sobre anexos são registradas na Auditoria com usuário e horário.</p></section><button type="button" className="button outline" onClick={() => setOpen(false)}>Entendi</button></div></Modal>}</>;
}

export default function RestrictedRecords({ student, onBack, notify, permissions = [], onChanged }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [removeAttachment, setRemoveAttachment] = useState(false);
  const fileRef = useRef(null);
  const canWrite = permissions.includes('records:write');
  const canUseAttachments = permissions.includes('records:attachments');

  const load = async (signal) => {
    const data = await request(`/api/students/${student.id}/records`, { signal });
    if (!signal?.aborted) { setRecords(data); setError(''); }
    return data;
  };
  const consult = async (recordId, signal) => {
    await request(`/api/records/${recordId}/consult`, { method: 'POST', body: '{}', signal });
    if (!signal?.aborted) setActiveId(recordId);
  };
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    load(controller.signal).then(async (data) => { if (!controller.signal.aborted && data[0]) await consult(data[0].id, controller.signal); }).catch((reason) => { if (!controller.signal.aborted) setError(reason.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [student.id]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [Boolean(form)]);

  const active = records.find((item) => item.id === activeId) || records[0];
  const shown = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('pt-BR');
    return records.filter((item) => !query || `${item.code} ${item.title} ${item.kind} ${item.documentType} ${item.origin}`.toLocaleLowerCase('pt-BR').includes(query));
  }, [records, search]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const openForm = (record = null) => { setError(''); setAttachmentFile(null); setRemoveAttachment(false); setForm({ ...emptyRecord(student), ...record }); };
  const closeForm = () => { if (!busy) { setForm(null); setError(''); setAttachmentFile(null); setRemoveAttachment(false); } };
  const selectFile = (file) => {
    if (!file) return;
    if (!allowedTypes.includes(file.type) || !file.size || file.size > maxAttachmentSize) {
      setError('Selecione um PDF, PNG ou JPG de até 5 MB. O arquivo não pode estar vazio.');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setAttachmentFile(file); setRemoveAttachment(false); setError('');
  };
  const clearAttachment = () => { setAttachmentFile(null); setRemoveAttachment(Boolean(form.attachmentName || form.attachment)); if (fileRef.current) fileRef.current.value = ''; };

  const submit = async (event) => {
    event.preventDefault();
    if (busy || !canWrite) return;
    if (!form.studentName.trim()) { setError('Informe o nome do estudante.'); return; }
    const keys = ['studentName', 'enrollment', 'courseClass', 'documentType', 'origin', 'documentDate', 'receivedDate', 'validity', 'context', 'internalNotes'];
    const payload = Object.fromEntries(keys.map((key) => [key, form[key] || '']));
    payload.title = form.title.trim() || (form.documentType ? `${form.documentType} recebido` : 'Registro de acompanhamento');
    payload.kind = form.documentType ? 'Documento recebido' : 'Registro interno';
    setBusy(true); setError('');
    let recordSaved = false;
    let attachmentSaved = false;
    let completionMessage = '';
    try {
      let saved = await request(form.id ? `/api/records/${form.id}` : `/api/students/${student.id}/records`, { method: form.id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      recordSaved = true;
      setForm({ ...emptyRecord(student), ...saved });
      setRecords((current) => [saved, ...current.filter((record) => record.id !== saved.id)]);
      setActiveId(saved.id);
      if (attachmentFile) {
        const data = await readFile(attachmentFile);
        saved = await request(`/api/records/${saved.id}/attachment`, { method: 'POST', body: JSON.stringify({ name: attachmentFile.name, mimeType: attachmentFile.type, data }) });
        attachmentSaved = true;
        setAttachmentFile(null);
      } else if (removeAttachment) {
        saved = await request(`/api/records/${saved.id}/attachment`, { method: 'DELETE' });
        attachmentSaved = true;
        setRemoveAttachment(false);
      }
      setForm({ ...emptyRecord(student), ...saved });
      setRecords((current) => [saved, ...current.filter((record) => record.id !== saved.id)]);
      await load();
      setForm(null);
      completionMessage = `Registro ${saved.code} salvo${attachmentSaved ? ' com a alteração do anexo' : ''}.`;
    } catch (reason) {
      setError(recordSaved ? `Os dados do registro foram salvos. ${attachmentSaved ? 'A alteração do anexo também foi salva. ' : ''}${reason.message} Você pode tentar novamente nesta tela.` : reason.message);
    }
    if (recordSaved) {
      try { await onChanged?.(); }
      catch {
        const message = 'Não foi possível atualizar os dados das outras telas. Recarregue os dados.';
        if (completionMessage) completionMessage += ` ${message}`;
        else setError((current) => `${current} ${message}`);
      }
    }
    setBusy(false);
    if (completionMessage) notify?.(completionMessage);
  };

  const downloadAttachment = async (record) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/records/${record.id}/attachment`, { credentials: 'same-origin' });
      if (!response.ok) {
        if (response.status === 401) window.dispatchEvent(new Event('nae-session-expired'));
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Não foi possível baixar o anexo.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = record.attachment?.name || record.attachmentName || 'anexo';
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };

  if (form) {
    const existingName = form.attachment?.name || form.attachmentName;
    const currentName = attachmentFile?.name || (!removeAttachment ? existingName : '');
    return <div className="rr-page">
      <header className="rr-heading"><div><h1>{form.id ? `Editar registro ${form.code}` : 'Novo registro restrito'}</h1><p>{student.name}</p></div><button type="button" className="button outline" disabled={busy} onClick={closeForm}><ArrowLeft size={15} />Voltar aos registros</button></header>
      <form className="rr-form-grid" onSubmit={submit}>
        <div className="rr-form-main">
          <section className="panel rr-section">
            <h2>Identificação e contexto educacional</h2>
            <label className="field">Nome do estudante <span>*</span><input required disabled={busy} maxLength="120" value={form.studentName} onChange={(event) => update('studentName', event.target.value)} /></label>
            <div className="rr-two"><label className="field">Matrícula (opcional)<input disabled={busy} maxLength="30" value={form.enrollment} onChange={(event) => update('enrollment', event.target.value)} /></label><label className="field">Curso / turma (opcional)<input disabled={busy} maxLength="120" value={form.courseClass} onChange={(event) => update('courseClass', event.target.value)} /></label></div>
            <label className="field">Título do registro (opcional)<input disabled={busy} maxLength="120" value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Ex.: Acolhimento inicial" /></label>
            <label className="field">Contexto educacional e necessidades informadas<textarea disabled={busy} rows="4" maxLength="2000" value={form.context} onChange={(event) => update('context', event.target.value)} /></label>
            <label className="field">Observações internas (opcional)<textarea disabled={busy} rows="3" maxLength="1500" value={form.internalNotes} onChange={(event) => update('internalNotes', event.target.value)} /></label>
          </section>
          <section className="panel rr-section">
            <div className="rr-panel-head"><h2>Documento recebido (opcional)</h2><HelpButton topic="documentos">Ajuda</HelpButton></div>
            <div className="rr-two">
              <label className="field">Tipo de documento<select disabled={busy} value={form.documentType} onChange={(event) => update('documentType', event.target.value)}><option value="">Sem documento • registro interno</option>{documentTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label className="field">Origem do documento<input maxLength="160" disabled={busy || !form.documentType} value={form.origin} onChange={(event) => update('origin', event.target.value)} /></label>
              <label className="field">Data do documento<input type="date" disabled={busy || !form.documentType} value={form.documentDate} onChange={(event) => update('documentDate', event.target.value)} /></label>
              <label className="field">Data de recebimento<input type="date" disabled={busy || !form.documentType} value={form.receivedDate} onChange={(event) => update('receivedDate', event.target.value)} /></label>
            </div>
            <label className="field">Validade expressa no documento<input maxLength="120" disabled={busy || !form.documentType} value={form.validity} onChange={(event) => update('validity', event.target.value)} /></label>
            <h3><Paperclip size={16} /> Anexo opcional</h3>
            {canUseAttachments ? <>
              <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg" hidden disabled={busy} aria-label="Selecionar anexo do registro" onChange={(event) => selectFile(event.target.files?.[0])} />
              <div className="rr-attachment"><button type="button" className="button outline" disabled={busy} onClick={() => { if (fileRef.current) { fileRef.current.value = ''; fileRef.current.click(); } }}><Paperclip size={15} />{currentName ? 'Substituir arquivo' : 'Selecionar arquivo'}</button>{currentName && <button type="button" className="button outline" disabled={busy} onClick={clearAttachment}><X size={15} />Remover anexo</button>}</div>
              <p role="status">{currentName ? `${currentName}${attachmentFile ? ` • ${fileSize(attachmentFile.size)} • aguardando salvar` : ''}` : removeAttachment ? 'O anexo será removido ao salvar.' : 'Nenhum arquivo selecionado.'}</p>
              <small className="rr-hint">PDF, PNG ou JPG • até 5 MB.</small>
            </> : <p>Anexos exigem permissão específica da conta.</p>}
          </section>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="rr-actions"><small>* Nome obrigatório.</small><button type="button" className="button outline" disabled={busy} onClick={closeForm}>Cancelar</button><button className="button primary" disabled={busy || !canWrite}><Check size={15} />{busy ? 'Salvando…' : 'Salvar registro'}</button></div>
        </div>
        <aside className="rr-side"><section className="panel"><h2><LockKeyhole size={16} /> Registro restrito</h2><p>{student.name}</p><AuthorizationHelp /></section></aside>
      </form>
    </div>;
  }

  return <div className="rr-page">
    <header className="rr-heading"><div><h1>Registros restritos</h1><p>{student.name} • {student.course} • Matrícula {student.enrollment}</p></div><div className="rr-heading-actions"><AuthorizationHelp /><button type="button" className="button outline" onClick={onBack}><ArrowLeft size={15} />Voltar</button>{canWrite && <button type="button" className="button primary" onClick={() => openForm()}><Plus size={16} />Novo registro</button>}</div></header>
    {error && <div className="data-error" role="alert"><span>{error}</span><button className="button outline" onClick={() => load().catch((reason) => setError(reason.message))}>Tentar novamente</button></div>}
    <section className="panel rr-section">
      <div className="rr-panel-head"><h2>Registros e documentos</h2><span className="count-chip">{records.length} {records.length === 1 ? 'item' : 'itens'}</span></div>
      <label className="field rr-search">Buscar registro ou documento<span className="rr-search-input"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Título, tipo ou origem" /></span></label>
      {loading ? <p role="status">Carregando registros…</p> : shown.length ? <div className="table-wrap"><table className="rr-table"><thead><tr><th>Registro</th><th>Data</th><th>Anexo</th><th>Ação</th></tr></thead><tbody>{shown.map((record) => <tr key={record.id} className={active?.id === record.id ? 'is-active' : ''}><td><strong>{record.title}</strong><small>{record.code} • {record.kind}</small></td><td>{shortDate(record.receivedDate || record.documentDate || record.createdAt)}</td><td>{record.attachment?.name || record.attachmentName || 'Sem anexo'}</td><td>{active?.id === record.id ? <span className="rr-current">Em consulta</span> : <button className="text-action" onClick={() => consult(record.id).catch((reason) => setError(reason.message))}>Consultar</button>}</td></tr>)}</tbody></table></div> : <div className="empty-state"><p>{records.length ? 'Nenhum registro corresponde à busca.' : 'Nenhum registro restrito para este estudante.'}</p></div>}
    </section>
    {active && <section className="panel rr-section rr-detail">
      <div className="rr-panel-head"><div><h2>{active.title}</h2><p>{active.code} • {active.kind} • {shortDate(active.createdAt)}</p></div><LockKeyhole size={18} className="rr-lock-icon" /></div>
      <h3>Identificação e contexto</h3><p>{active.studentName}{active.enrollment ? ` • ${active.enrollment}` : ''}{active.courseClass ? ` • ${active.courseClass}` : ''}</p><p>{active.context || 'Contexto educacional não informado.'}</p>
      {active.documentType && <><h3>Documento recebido</h3><p>{active.documentType}{active.origin ? ` • ${active.origin}` : ''}{active.documentDate ? ` • emissão ${shortDate(active.documentDate)}` : ''}{active.receivedDate ? ` • recebido em ${shortDate(active.receivedDate)}` : ''}{active.validity ? ` • validade ${active.validity}` : ''}</p></>}
      {active.internalNotes && <><h3>Observações internas</h3><p>{active.internalNotes}</p></>}
      {(active.attachment || active.attachmentName) && <><h3>Anexo</h3><p>{active.attachment?.name || active.attachmentName}{active.attachment?.size ? ` • ${fileSize(active.attachment.size)}` : ''}</p></>}
      <div className="rr-detail-actions">{canWrite && <button className="button outline" disabled={busy} onClick={() => openForm(active)}>Editar registro</button>}{active.attachment && canUseAttachments && <button className="button outline" disabled={busy} onClick={() => downloadAttachment(active)}><Download size={15} />Baixar anexo</button>}</div>
    </section>}
    {active && <section className="panel rr-section"><h2>Histórico do registro</h2><div className="table-wrap"><table className="rr-history"><thead><tr><th>Quem</th><th>Quando</th><th>Ação</th></tr></thead><tbody>{(active.history || []).map((item) => <tr key={item.id}><td>{item.user}</td><td>{moment(item.at)}</td><td>{item.text}</td></tr>)}</tbody></table></div>{!active.history?.length && <p>Nenhuma alteração registrada.</p>}</section>}
  </div>;
}
