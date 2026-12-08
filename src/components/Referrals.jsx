import { useState } from 'react';
import { ArrowRight, CircleHelp, FileText } from 'lucide-react';
import Modal from './Modal.jsx';

export const referralStatuses = ['Registrado'];
export const statusText = () => 'Registrado no NAE';
const dateShort = (date) => date ? date.split('-').reverse().join('/') : '—';
const moment = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(date);
};
const reasons = ['Apoio para organização dos estudos', 'Apoio para adaptação curricular', 'Apoio para reforço acadêmico', 'Apoio para acompanhamento acadêmico', 'Apoio para acessibilidade', 'Outro motivo educacional'];

function PrivacyButton({ title = 'Ajuda' }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="button outline" title="Ajuda sobre encaminhamentos" aria-label="Ajuda sobre encaminhamentos" onClick={() => setOpen(true)}><CircleHelp size={16} />{title}</button>{open && <Modal title="Encaminhamentos à Coordenação" onClose={() => setOpen(false)}><div className="help-dialog"><section><h3>Responsabilidades</h3><p>O NAE registra o contexto educacional e o apoio solicitado. A Coordenação analisa a solicitação e define a orientação pedagógica final. O NAE não altera o andamento da análise.</p></section><section><h3>Compartilhamento mínimo</h3><p>Inclua somente dados necessários e autorizados. Documentos, laudos, diagnósticos, CID e observações restritas ficam separados do encaminhamento.</p></section><section><h3>Atualizações da Coordenação</h3><p>Este ambiente registra a solicitação localmente. Não há integração para enviar encaminhamentos ou receber visualizações e respostas da Coordenação. O histórico mostra somente ações registradas no NAE.</p></section><button type="button" className="button outline" onClick={() => setOpen(false)}>Entendi</button></div></Modal>}</>;
}

function Counter({ title, count, caption }) { return <div className="metric-card"><div><span>{title}</span><strong>{String(count).padStart(2, '0')}</strong><small>{caption}</small></div></div>; }

export default function Referrals({ referrals, students, initialReferral, showForm, onSave, busy, onCancel, onDetails, canEdit = false }) {
  const [search, setSearch] = useState('');
  if (showForm && canEdit) return <ReferralForm key={initialReferral?.id || initialReferral?.studentId || 'new'} students={students} initialReferral={initialReferral} onSave={onSave} onCancel={onCancel} busy={busy} />;
  const filtered = referrals.filter((item) => `${item.student} ${item.course} ${item.className || ''} ${item.subject}`.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));
  return <div className="referral-page">
    <div className="metric-grid referral-metrics"><Counter title="Encaminhamentos registrados" count={referrals.length} caption="Registros locais do NAE" /><Counter title="Estudantes atendidos" count={new Set(referrals.map((item) => item.studentId)).size} caption="Com encaminhamento registrado" /><Counter title="Cursos envolvidos" count={new Set(referrals.map((item) => item.course).filter(Boolean)).size} caption="Nos registros disponíveis" /></div>
    <section className="panel referral-list-panel"><div className="rr-panel-head"><h2>Solicitações registradas</h2><PrivacyButton /></div><div className="referral-filters"><label className="field">Buscar<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Estudante, curso, turma ou motivo" /></label></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Estudante / turma</th><th>Motivo / apoio</th><th>Situação</th><th>Ação</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><strong className="person-name">{item.student}</strong><span className="student-class">{item.className || 'Turma não informada'}</span></td><td>{item.subject}</td><td>Registrado no NAE<small className="student-class">Sem atualização da Coordenação</small></td><td><button className="text-action" onClick={() => onDetails(item)}>Ver histórico <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <div className="empty-state"><p>Nenhuma solicitação encontrada.</p></div>}
    </section>
  </div>;
}

function ReferralForm({ students, initialReferral, onSave, onCancel, busy }) {
  const [form, setForm] = useState(() => ({ studentId: initialReferral?.studentId || '', className: initialReferral?.className || '', subject: initialReferral?.subject || '', destination: initialReferral?.destination || 'Coordenação', context: initialReferral?.context || '', support: initialReferral?.support || '', note: initialReferral?.note || '' }));
  const selected = students.find((student) => student.id === form.studentId);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const options = reasons.includes(form.subject) || !form.subject ? reasons : [form.subject, ...reasons];
  const supports = form.support.split('\n').map((item) => item.trim()).filter(Boolean);
  return <div className="referral-form-grid"><form className="panel referral-fields" onSubmit={(event) => { event.preventDefault(); onSave(form); }}><div className="rr-panel-head"><h2>Dados do encaminhamento</h2><PrivacyButton /></div><div className="referral-field-grid">
    <label className="field">Estudante <span>*</span><select required value={form.studentId} onChange={(event) => { const student = students.find((item) => item.id === event.target.value); setForm((current) => ({ ...current, studentId: event.target.value, className: student?.className || '' })); }}><option value="">Selecione estudante</option>{students.map((student) => <option value={student.id} key={student.id}>{student.name} • {student.enrollment}</option>)}</select></label>
    <label className="field">Turma (se conhecida)<input maxLength="100" value={form.className} onChange={(event) => update('className', event.target.value)} placeholder="Turma" /></label>
    <label className="field">Motivo <span>*</span><select required value={form.subject} onChange={(event) => update('subject', event.target.value)}><option value="">Selecione o motivo</option>{options.map((reason) => <option key={reason}>{reason}</option>)}</select></label>
    <label className="field">Destinatário<select required value={form.destination} onChange={(event) => update('destination', event.target.value)}>{[...new Set([form.destination, 'Coordenação', 'Coordenação do curso', 'Coordenação acadêmica'])].map((item) => <option key={item}>{item}</option>)}</select></label>
    <label className="field full">Contexto educacional relevante <span>*</span><input required maxLength="220" value={form.context} onChange={(event) => update('context', event.target.value)} placeholder="Descreva a necessidade acadêmica e o contexto da solicitação." /></label>
    <label className="field full">Apoio solicitado (opcional)<textarea rows="4" maxLength="600" value={form.support} onChange={(event) => update('support', event.target.value)} placeholder={'Um apoio por linha. Ex.:\nTempo adicional para atividades e provas'} /></label>
    <label className="field full">Observações complementares (opcional)<textarea rows="3" maxLength="500" value={form.note} onChange={(event) => update('note', event.target.value)} placeholder="Contexto educacional necessário à solicitação." /></label>
  </div><div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy || !students.length}><FileText size={16} />{busy ? 'Salvando…' : initialReferral?.id ? 'Salvar alterações' : 'Registrar encaminhamento'}</button></div></form>
    <aside className="panel referral-summary"><h2>Resumo do encaminhamento</h2><p>{selected ? `${selected.name}${form.className ? ` • ${form.className}` : ''}` : 'Selecione um estudante'}</p><p>{form.destination} • {form.subject || 'Motivo a informar'}</p>{supports.length > 0 && <p>Apoios: {supports.join(', ')}.</p>}<span className="status slate">Registro local do NAE</span></aside></div>;
}

export function ReferralDetail({ referral, onStudent, onEdit, onBack, canEdit = false }) {
  const supports = (referral.support || '').split('\n').map((item) => item.trim()).filter(Boolean);
  const history = referral.history || [];
  return <div className="detail-columns referral-detail-columns"><section className="panel referral-detail-main"><div className="rr-panel-head"><h2>Resumo da solicitação</h2><PrivacyButton /></div><span className="status slate">Registrado no NAE</span><p className="referral-headline">{referral.student} • {referral.className || 'Turma não informada'} • {referral.subject}</p>
    <div className="referral-context"><p>Contexto: {referral.context || 'Contexto não detalhado.'}</p>{supports.length > 0 && <p>Apoios solicitados: {supports.join(', ')}.</p>}<p>Destino: {referral.destination}</p>{referral.note && <p>Observações: {referral.note}</p>}</div>
    <div className="detail-info"><span>Situação na Coordenação</span><strong>Sem atualização da Coordenação</strong></div>
    <div className="form-actions"><button className="button outline" onClick={onBack}>Voltar aos encaminhamentos</button>{canEdit && <button className="button outline" onClick={onEdit}>Editar encaminhamento</button>}</div></section>
    <aside className="panel status-side referral-history"><h2>Histórico do NAE</h2><p className="referral-history-date">Registrado em {dateShort(referral.createdAt)}</p><ol>{history.map((item) => <li key={item.id}><strong>{moment(item.at)} • {item.user}</strong><span>{item.text}</span></li>)}</ol>{!history.length && <p>Nenhuma alteração registrada.</p>}{onStudent && <button className="button primary wide" onClick={onStudent}>Abrir ficha</button>}</aside></div>;
}
