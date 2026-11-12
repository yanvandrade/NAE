import { useState } from 'react';
import { ArrowRight, CircleHelp, FileText } from 'lucide-react';
import Modal from './Modal.jsx';

export const referralStatuses = ['Registrado', 'Pendente', 'Visualizado', 'Concluído'];
export const statusText = (value) => value === 'Pendente' ? 'Pendente de análise' : value;
const dateShort = (date) => date ? date.split('-').reverse().join('/') : '—';
const moment = (value) => {
  const date = new Date(value);
  return `${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)} • ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(date)}`;
};
const reasons = ['Apoio para organização dos estudos', 'Apoio para adaptação curricular', 'Apoio para reforço acadêmico', 'Apoio para acompanhamento acadêmico', 'Apoio para acessibilidade', 'Outro motivo educacional'];
const tone = (status) => ({ Pendente: 'amber', Registrado: 'slate', Visualizado: 'blue', Concluído: 'green' })[status] || 'blue';

function PrivacyButton({ title = 'Responsabilidades e privacidade' }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="button outline" onClick={() => setOpen(true)}><CircleHelp size={16} />{title}</button>{open && <Modal title={title} onClose={() => setOpen(false)}><div className="help-dialog"><section><h3>Papéis</h3><p>O NAE registra o contexto educacional e o apoio necessário. A Coordenação analisa a solicitação e define a orientação pedagógica final.</p></section><section><h3>Compartilhamento mínimo</h3><p>Compartilhe apenas dados necessários e autorizados. Professores não devem receber laudos, diagnósticos, CID ou histórico restrito.</p></section><section><h3>Nesta demonstração</h3><p>Os registros são locais e fictícios. Não há envio externo nem retorno automático da Coordenação.</p></section><button type="button" className="button outline" onClick={() => setOpen(false)}>Entendi</button></div></Modal>}</>;
}

function Counter({ title, count, caption }) { return <div className="metric-card"><div><span>{title}</span><strong>{String(count).padStart(2, '0')}</strong><small>{caption}</small></div></div>; }

export default function Referrals({ referrals, students, initialReferral, showForm, onSave, busy, onCancel, onDetails }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  if (showForm) return <ReferralForm key={initialReferral?.id || initialReferral?.studentId || 'new'} students={students} initialReferral={initialReferral} onSave={onSave} onCancel={onCancel} busy={busy} />;
  const filtered = referrals.filter((item) => (!status || item.status === status) && `${item.student} ${item.course} ${item.className || ''} ${item.subject}`.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));
  return <div className="referral-page">
    <div className="metric-grid referral-metrics"><Counter title="Pendentes de análise" count={referrals.filter((item) => item.status === 'Pendente').length} caption="Dados fictícios • análise da Coordenação não implementada." /><Counter title="Solicitações registradas" count={referrals.length} caption="Total no exemplo" /><Counter title="Apenas registrado" count={referrals.filter((item) => item.status === 'Registrado').length} caption="Sem envio real à Coordenação" /></div>
    <section className="panel referral-list-panel"><h2>Solicitações registradas</h2><div className="referral-filters"><label className="field">Buscar<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Estudante, turma ou motivo" /></label><label className="field">Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos os status</option>{referralStatuses.map((item) => <option value={item} key={item}>{statusText(item)}</option>)}</select></label></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Estudante / turma</th><th>Motivo / apoio</th><th>Status</th><th>Ação</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><strong className="person-name">{item.student}</strong><span className="student-class">{item.className || 'Turma não informada'}</span></td><td>{item.subject}</td><td>{statusText(item.status)}</td><td><button className="text-action" onClick={() => onDetails(item)}>Ver histórico <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <div className="empty-state"><p>Nenhuma solicitação encontrada. Ajuste os filtros ou registre um encaminhamento.</p></div>}
    </section>
    <section className="report-privacy"><strong>Registre apenas dados necessários e autorizados.</strong><PrivacyButton /></section>
  </div>;
}

function ReferralForm({ students, initialReferral, onSave, onCancel, busy }) {
  const [form, setForm] = useState(() => ({ studentId: initialReferral?.studentId || '', className: initialReferral?.className || '', subject: initialReferral?.subject || '', destination: initialReferral?.destination || 'Coordenação', context: initialReferral?.context || '', support: initialReferral?.support || '', note: initialReferral?.note || '' }));
  const selected = students.find((student) => student.id === form.studentId);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const options = reasons.includes(form.subject) || !form.subject ? reasons : [form.subject, ...reasons];
  const supports = form.support.split('\n').map((item) => item.trim()).filter(Boolean);
  return <div className="referral-form-grid"><form className="panel referral-fields" onSubmit={(event) => { event.preventDefault(); onSave(form); }}><h2>Dados do encaminhamento</h2><div className="referral-field-grid">
    <label className="field">Estudante <span>*</span><select required value={form.studentId} onChange={(event) => { const student = students.find((item) => item.id === event.target.value); setForm((current) => ({ ...current, studentId: event.target.value, className: current.className || student?.className || '' })); }}><option value="">Selecione estudante</option>{students.map((student) => <option value={student.id} key={student.id}>{student.name} • {student.enrollment}</option>)}</select></label>
    <label className="field">Turma (se conhecida)<input maxLength="100" value={form.className} onChange={(event) => update('className', event.target.value)} placeholder="Turma" /></label>
    <label className="field">Motivo <span>*</span><select required value={form.subject} onChange={(event) => update('subject', event.target.value)}><option value="">Selecione o motivo</option>{options.map((reason) => <option key={reason}>{reason}</option>)}</select></label>
    <label className="field">Destinatário<select required value={form.destination} onChange={(event) => update('destination', event.target.value)}>{[...new Set([form.destination, 'Coordenação', 'Coordenação do curso', 'Coordenação acadêmica'])].map((item) => <option key={item}>{item}</option>)}</select></label>
    <label className="field full">Contexto educacional relevante <span>*</span><input required maxLength="220" value={form.context} onChange={(event) => update('context', event.target.value)} placeholder="Descreva a necessidade acadêmica e o contexto da solicitação." /></label>
    <label className="field full">Apoio solicitado (opcional)<textarea rows="4" maxLength="600" value={form.support} onChange={(event) => update('support', event.target.value)} placeholder={'Um apoio por linha. Ex.:\nTempo adicional para atividades e provas'} /></label>
    <label className="field full">Observações complementares (opcional)<textarea rows="3" maxLength="500" value={form.note} onChange={(event) => update('note', event.target.value)} placeholder="Use só o contexto educacional necessário e autorizado. Não inclua diagnóstico, CID, laudo ou histórico sensível." /></label>
  </div><div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy || !students.length}><FileText size={16} />{busy ? 'Salvando…' : initialReferral?.id ? 'Salvar alterações' : 'Registrar encaminhamento'}</button></div></form>
    <aside className="panel referral-summary"><h2>Resumo do encaminhamento</h2><p>{selected ? `${selected.name}${form.className ? ` • ${form.className}` : ''}` : 'Selecione um estudante'}</p><p>{form.destination} • {form.subject || 'motivo a informar'}</p>{supports.length ? <p>Apoios: {supports.join(', ').toLocaleLowerCase('pt-BR')}.</p> : <p className="muted-copy">O apoio solicitado será apresentado aqui.</p>}<p>Solicitação do NAE, ainda não aprovada. Sem gravação externa ou envio real.</p><div className="info-box blue-box"><strong>Privacidade e responsabilidades</strong><PrivacyButton title="Privacidade e responsabilidades" /></div></aside></div>;
}

export function ReferralDetail({ referral, onStudent, onStatus, onEdit, onBack, busy }) {
  const supports = (referral.support || '').split('\n').map((item) => item.trim()).filter(Boolean);
  const history = referral.history || [];
  return <div className="detail-columns referral-detail-columns"><section className="panel referral-detail-main"><h2>Resumo da solicitação</h2><span className={`status ${tone(referral.status)}`}>{statusText(referral.status)}</span><p className="referral-headline">{referral.student} • {referral.className || 'Turma não informada'} • {referral.subject}</p>
    <div className="referral-context"><p>Contexto: {referral.context || 'Contexto não detalhado.'}</p>{supports.length > 0 && <p>Apoios: {supports.join(', ').toLocaleLowerCase('pt-BR')}.</p>}<p>Destino: {referral.destination} • acompanhamento: Equipe NAE.</p>{referral.note && <p>Observações: {referral.note}</p>}</div>
    <div className="note-box"><h2>Apoios solicitados</h2>{referral.status === 'Concluído' ? <p>Orientação concluída pela Coordenação (registro demonstrativo).</p> : <p>Solicitação ainda não aprovada.</p>}</div>
    <div className="info-box blue-box"><strong>Privacidade e compartilhamento</strong><PrivacyButton title="Responsabilidade da Coordenação" /></div>
    <label className="field referral-status-update">Atualizar situação<select value={referral.status} disabled={busy} onChange={(event) => onStatus(referral, event.target.value)}>{referralStatuses.map((item) => <option key={item} value={item}>{statusText(item)}</option>)}</select></label>
    <div className="form-actions"><button className="button outline" onClick={onBack}>Voltar aos encaminhamentos</button><button className="button outline" onClick={onEdit}>Editar encaminhamento</button></div></section>
    <aside className="panel status-side referral-history"><h2>Histórico do NAE</h2><p className="referral-history-date">Registrado em {dateShort(referral.createdAt)}</p><ol>{history.map((item) => <li key={item.id}><strong>{moment(item.at)} • {item.user}</strong><span>{item.text}</span></li>)}</ol><p className="section-hint">Histórico fictício • sem análise ou resposta da Coordenação.</p><p className="section-hint">Uso interno • autorização individual para este recurso.</p><button className="button primary wide" onClick={onStudent}>Abrir ficha</button></aside></div>;
}
