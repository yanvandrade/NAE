import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, FileText, LockKeyhole, UsersRound } from 'lucide-react';
import { availableTimes } from '../lib/scheduling.js';
import { displayStudentPeriod } from '../lib/students.js';
import { HelpButton } from './Help.jsx';
import { api } from '../lib/api.js';

const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const nowTime = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
const capitalize = (value) => value.charAt(0).toLocaleUpperCase('pt-BR') + value.slice(1);
export const dateLabel = (value, short = false) => {
  if (!value) return '—';
  if (short) return value.split('-').reverse().join('/');
  return capitalize(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${value}T12:00:00`)));
};
const dayTitle = (value) => capitalize(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${value}T12:00:00`)));
const moment = (value) => {
  const date = new Date(value);
  return `${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)} • ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(date)}`;
};
const endTime = (time, duration = 40) => {
  const [hours, mins] = time.split(':').map(Number);
  const total = hours * 60 + mins + Number(duration || 40);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};
const padded = (value) => String(value ?? 0).padStart(2, '0');
export const statusLabel = (status) => status === 'Enc. registrado' ? 'Encaminhamento registrado' : status;
export const appointmentStatuses = ['Agendado', 'Em acolhimento', 'Em acompanhamento', 'Enc. registrado', 'Concluído', 'Remarcado'];
const reasons = ['Organização dos estudos', 'Adaptação acadêmica', 'Nivelamento', 'Apoio à aprendizagem', 'Orientação pedagógica', 'Planejamento acadêmico', 'Suporte ao TCC', 'Revisão de matérias', 'Demanda curricular', 'Outro assunto acadêmico'];
const statusTone = { Agendado: 'blue', 'Em acolhimento': 'amber', 'Em acompanhamento': 'blue', 'Enc. registrado': 'violet', Concluído: 'green', Remarcado: 'slate', 'Novo cadastro': 'violet', Pendente: 'amber', Registrado: 'slate', Visualizado: 'blue' };

/** Próximo horário livre do dia (a partir de agora, quando a data é hoje). */
export function nextFreeTime(dayAppointments, date) {
  const slots = availableTimes(dayAppointments, 40);
  if (date < todayISO()) return '';
  const from = date === todayISO() ? nowTime() : '00:00';
  return slots.find((slot) => slot >= from) || '';
}

function Empty({ children = 'Nenhum registro encontrado.' }) { return <div className="empty-state"><CalendarDays size={24} /><p>{children}</p></div>; }
function Metric({ title, value, caption, icon: Icon, amber }) { return <div className="metric-card"><div><span>{title}</span><strong>{padded(value)}</strong><small>{caption}</small></div>{Icon && <span className={`metric-icon ${amber ? 'amber' : 'blue'}`}><Icon size={20} /></span>}</div>; }
export function Pill({ value, plain = false }) { return <span className={`status ${plain ? 'blue' : statusTone[value] || 'blue'}`}>{statusLabel(value)}</span>; }
const appointmentActionLabel = (item) => `Ver atendimento de ${item.student} em ${dateLabel(item.date, true)} às ${item.time}`;
const referralActionLabel = (item, action, studentName = item.student) => `${action} de ${studentName}: ${item.subject}${item.createdAt ? `, registrado em ${dateLabel(item.createdAt, true)}` : ''}`;
function RestrictedIndicator({ visible }) {
  return visible ? <span className="restricted-indicator" title="Há registro restrito. O conteúdo exige autorização específica."><LockKeyhole size={12} />Registro restrito</span> : null;
}

export function Overview({ dashboard, date, setPage, onDetails, onReferral }) {
  const all = dashboard?.appointments || [];
  const scheduled = all.filter((item) => item.status === 'Agendado');
  const upcoming = scheduled.slice(0, 5);
  const refs = dashboard?.referrals || [];
  return <div className="overview-layout">
    <div className="metric-grid overview-metrics">
      <Metric title="Atendimentos hoje" value={dashboard?.today} caption={`${scheduled.length} agendados • ${all.length - scheduled.length} em outras etapas`} icon={CalendarDays} />
      <Metric title="Estudantes acompanhados" value={dashboard?.accompanied} caption="Neste semestre" icon={UsersRound} />
      <Metric title="Encaminhamentos registrados" value={refs.length} caption="Registros locais do NAE" icon={FileText} amber />
    </div>
    <div className="overview-grid">
      <section className="panel agenda-panel"><div className="panel-title-row"><div><h2>Próximos atendimentos</h2><p>{dateLabel(date)}</p></div><button className="button outline" onClick={() => setPage('agenda')}>Ver agenda</button></div>
        {upcoming.length ? <div className="table-wrap"><table><thead><tr><th>Horário</th><th>Estudante</th><th>Status</th><th>Ação</th></tr></thead><tbody>{upcoming.map((item) => <tr key={item.id}><td>{item.time}</td><td><strong className="person-name">{item.student}</strong><small className="person-sub">{item.course} • {displayStudentPeriod(item.period)}</small><RestrictedIndicator visible={item.hasRestrictedRecords} /></td><td><Pill value={item.status} plain /></td><td><button className="text-action" aria-label={appointmentActionLabel(item)} onClick={() => onDetails(item)}>Ver atendimento <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>Não há próximos agendamentos para hoje.</Empty>}
        <div className="table-foot">Exibindo {upcoming.length} {upcoming.length === 1 ? 'próximo agendado' : 'próximos agendados'}</div>
      </section>
      <section className="panel referral-panel"><div className="panel-title-row"><h2>Encaminhamentos à Coordenação</h2><HelpButton topic="encaminhamentos">Ajuda</HelpButton></div><div className="referral-mini-list">{refs.slice(0, 2).map((item) => <button key={item.id} className="mini-referral" aria-label={referralActionLabel(item, "Ver registro e histórico do encaminhamento")} onClick={() => onReferral?.(item, 'referral')}><strong>{item.student}</strong><small>{item.course} • {item.subject.replace(/^Apoio para /, '').replace(/^./, (letter) => letter.toLocaleUpperCase('pt-BR'))}</small><small>Registrado no NAE • Sem atualização da Coordenação</small><span><FileText size={15} />Ver registro e histórico</span></button>)}{!refs.length && <p className="muted-copy">Nenhum encaminhamento registrado.</p>}</div><button className="button outline wide" onClick={() => setPage('referrals')}>Ver encaminhamentos</button></section>
    </div>
  </div>;
}

export function Agenda({ date, setDate, appointments, dayAppointments = appointments, query, setQuery, statusFilter, setStatusFilter, onDetails }) {
  const [responsible, setResponsible] = useState('');
  const moveDate = (offset) => { const next = new Date(`${date}T12:00:00`); next.setDate(next.getDate() + offset); setDate(new Intl.DateTimeFormat('en-CA').format(next)); };
  const filtered = appointments.filter((item) => !responsible || item.responsible === responsible);
  const responsibles = [...new Set(dayAppointments.map((item) => item.responsible).filter(Boolean))];
  const filtersActive = Boolean(query || statusFilter !== 'Todos os status' || responsible);
  return <div className="agenda-page">
    <div className="agenda-filters">
      <div className="date-nav"><button className="icon-button" aria-label="Dia anterior" onClick={() => moveDate(-1)}><ChevronLeft size={17} /></button><button className="button primary" aria-pressed={date === todayISO()} onClick={() => setDate(todayISO())}>Hoje</button><button className="icon-button" aria-label="Próximo dia" onClick={() => moveDate(1)}><ChevronRight size={17} /></button></div>
      <label className="field">Período<input aria-label="Data" type="date" value={date} required onChange={(event) => { if (event.target.value) setDate(event.target.value); }} /></label>
      <label className="field">Responsável<select value={responsible} onChange={(event) => setResponsible(event.target.value)}><option value="">Toda a equipe</option>{responsibles.map((item) => <option key={item}>{item}</option>)}</select></label>
      <HelpButton topic="cadastro">Ajuda</HelpButton>
    </div>
    <section className="panel agenda-list"><div className="panel-title-row"><h2>{dayTitle(date)}</h2><details className="agenda-extra-filters" open={filtersActive || undefined}><summary>Buscar e filtrar</summary><label className="field">Buscar<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome ou matrícula" /></label><label className="field">Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>Todos os status</option>{appointmentStatuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}</select></label>{filtersActive && <button type="button" className="button outline" onClick={() => { setQuery(''); setStatusFilter('Todos os status'); setResponsible(''); }}>Limpar filtros</button>}</details></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Horário</th><th>Estudante</th><th>Responsável</th><th>Motivo educacional</th><th>Status</th><th>Ação</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td className="time-cell">{item.time}</td><td><strong className="person-name">{item.student}</strong><small className="person-sub">{item.course} • {displayStudentPeriod(item.period)}</small><RestrictedIndicator visible={item.hasRestrictedRecords} /></td><td>{item.responsible}</td><td>{item.kind}</td><td><Pill value={item.status} plain /></td><td><button className="text-action" aria-label={appointmentActionLabel(item)} onClick={() => onDetails(item)}>Ver atendimento <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>{dayAppointments.length ? 'Nenhum atendimento corresponde aos filtros.' : 'Nenhum atendimento nesta data. Escolha outra data ou registre um novo atendimento.'}</Empty>}
    </section>
  </div>;
}

export function Students({ students, allStudents = students, referrals = [], query, setQuery, courses, courseFilter, setCourseFilter, onDetails, canReadReferrals = false }) {
  const [status, setStatus] = useState('');
  const filtered = students.filter((student) => !status || student.status === status);
  return <div className="student-list-page"><div className="student-stats"><Metric title="Estudantes acompanhados" value={allStudents.length} caption="Neste semestre" />{canReadReferrals && <Metric title="Com encaminhamento" value={new Set(referrals.map((item) => item.studentId)).size} caption="Estudantes neste ambiente" />}<Metric title="Novos cadastros" value={allStudents.filter((student) => student.createdAt?.startsWith(todayISO().slice(0, 7))).length} caption="Neste mês" /></div>
    <section className="panel student-list-panel"><h2>Estudantes acompanhados</h2><div className="student-filters"><label className="field">Buscar<input aria-label="Buscar estudantes" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome ou matrícula" /></label><label className="field">Curso<select aria-label="Filtrar estudantes por curso" value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}>{courses.map((course) => <option key={course}>{course}</option>)}</select></label><label className="field">Situação<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option>{[...new Set(allStudents.map((student) => student.status))].map((item) => <option key={item}>{item}</option>)}</select></label></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Estudante</th><th>Curso / período / turma</th><th>Situação</th><th>Ação</th></tr></thead><tbody>{filtered.map((student) => <tr key={student.id}><td><strong className="person-name">{student.name}</strong><span className="student-enrollment">{student.enrollment}</span><RestrictedIndicator visible={student.hasRestrictedRecords} /></td><td>{student.course} • {displayStudentPeriod(student.period)}<span className="student-class">Turma: {student.className || 'não informada'}{student.shift ? ` • ${student.shift}` : ''}</span></td><td>{student.status}</td><td><button className="text-action" aria-label={`Abrir ficha de ${student.name}, ${student.enrollment}`} onClick={() => onDetails(student)}>Abrir ficha <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>Nenhum estudante encontrado. Ajuste os filtros ou cadastre um estudante.</Empty>}
      <p className="table-foot">Exibindo {filtered.length} de {allStudents.length} • Página 1 de 1</p>
    </section>
  </div>;
}

export function StudentDetail({ student, appointments, referrals, onAppointment, onReferral, onRestricted, onAgenda, onSaveAppointment, onCreateReferral, canReadRestricted = false, canReadAppointments = false, canReadReferrals = false, canWriteAppointments = false, canWriteReferrals = false, busy }) {
  const historyRef = useRef(null);
  const referralRef = useRef(null);
  const history = [...appointments].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const welcomes = history.filter((item) => /acolhimento/i.test(`${item.kind} ${item.status}`));
  const [historyFilter, setHistoryFilter] = useState('all');
  const [followUpId, setFollowUpId] = useState(() => history.find((item) => item.date <= todayISO())?.id || history[0]?.id || '');
  const [followUpDirty, setFollowUpDirty] = useState(false);
  const followedAppointment = history.find((item) => item.id === followUpId) || history[0];
  const shownHistory = historyFilter === 'welcome' ? welcomes : history;
  const scrollTo = (ref, filter) => { if (filter) setHistoryFilter(filter); ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const changeFollowUp = (event) => {
    if (followUpDirty && !window.confirm('Há alterações não salvas no acompanhamento. Descartar alterações e abrir outro atendimento?')) return;
    setFollowUpDirty(false);
    setFollowUpId(event.target.value);
  };
  return <div className="student-record-page">
    {(canReadAppointments || canReadReferrals) && <div className="student-quicklinks">{[{ label: 'Agenda', icon: CalendarDays, action: canReadAppointments ? onAgenda : undefined }, { label: 'Acolhimentos', icon: UsersRound, action: canReadAppointments ? () => scrollTo(historyRef, 'welcome') : undefined }, { label: 'Histórico', icon: Clock3, action: canReadAppointments ? () => scrollTo(historyRef, 'all') : undefined }, { label: 'Encaminhamentos', icon: FileText, action: canReadReferrals ? () => scrollTo(referralRef) : undefined }].filter(({ action }) => action).map(({ label, icon: Icon, action }) => <button className="panel" key={label} onClick={action}><span><Icon size={22} /></span>{label}</button>)}</div>}
    <div className={canReadAppointments || canReadReferrals ? "detail-columns student-detail-columns" : "student-profile-only"}><section className="panel profile-card"><h2>{student.name}</h2><Pill value={student.status} plain /><p className="profile-course">{student.course} • {displayStudentPeriod(student.period)}</p><p className="profile-enrollment">Matrícula {student.enrollment}</p>{(student.className || student.shift) && <div className="detail-info"><span>Turma / turno</span><strong>{[student.className, student.shift].filter(Boolean).join(' • ')}</strong></div>}<div className="detail-info"><span>Contato</span><strong>{student.email || 'E-mail não informado'}<br />{student.phone || 'Telefone não informado'}</strong></div><div className="detail-info"><span>Responsável</span><strong>{student.responsible || 'Equipe NAE'}</strong></div><RestrictedIndicator visible={student.hasRestrictedRecords} />{canReadRestricted && <button className="button outline" onClick={onRestricted}><LockKeyhole size={15} />Consultar registros restritos</button>}</section>
      <div className="detail-stack">
        {canReadAppointments && <section className="panel student-follow-up">
          <div className="panel-title-row"><h2>Acompanhamento educacional</h2><HelpButton topic="acompanhamento">Ajuda</HelpButton></div>
          {followedAppointment ? <><label className="field">Atendimento de referência<select value={followedAppointment.id} disabled={busy} onChange={changeFollowUp}>{history.map((item) => <option key={item.id} value={item.id}>{dateLabel(item.date, true)} às {item.time} • {item.kind}</option>)}</select></label><StudentFollowUp key={`${student.id}-${followedAppointment.id}`} appointment={followedAppointment} onSave={onSaveAppointment} onCreateReferral={canWriteReferrals ? onCreateReferral : undefined} canWrite={canWriteAppointments} onDirtyChange={setFollowUpDirty} busy={busy} /></> : <p className="muted-copy">Nenhum atendimento de referência registrado.</p>}
        </section>}
        {canReadAppointments && <section className="panel" ref={historyRef}><div className="panel-title-row"><h2>{historyFilter === 'welcome' ? 'Acolhimentos registrados' : 'Histórico de atendimentos'}</h2>{historyFilter === 'welcome' && <button className="button outline" onClick={() => setHistoryFilter('all')}>Ver todo o histórico</button>}</div>{shownHistory.length ? <div className="table-wrap"><table><thead><tr><th>Data</th><th>Atendimento</th><th>Situação</th>{onAppointment && <th>Ação</th>}</tr></thead><tbody>{shownHistory.map((item) => <tr key={item.id}><td>{dateLabel(item.date, true)}</td><td>{item.kind}</td><td>{statusLabel(item.status)}</td>{onAppointment && <td><button className="text-action" aria-label={appointmentActionLabel(item)} onClick={() => onAppointment(item)}>Ver atendimento <ArrowRight size={16} /></button></td>}</tr>)}</tbody></table></div> : <Empty>{historyFilter === 'welcome' ? 'Nenhum acolhimento registrado para este estudante.' : 'Os atendimentos registrados aparecerão aqui.'}</Empty>}</section>}
        {canReadReferrals && <section className="panel" ref={referralRef}><h2>Encaminhamento à Coordenação</h2>{referrals.length ? <div className="linked-list">{referrals.map((item) => <article className="student-referral-item" key={item.id}><p>Motivo: {item.subject}</p><p className="section-hint">Apoio solicitado à {item.destination || 'Coordenação'}</p><span className="status blue">Registrado no NAE</span><p className="section-hint">Sem atualização da Coordenação</p>{onReferral && <button className="button outline" aria-label={referralActionLabel(item, "Ver encaminhamento", student.name)} onClick={() => onReferral(item)}>Ver encaminhamento</button>}</article>)}</div> : <p className="muted-copy">Nenhum encaminhamento registrado para este cadastro.</p>}</section>}</div>
    </div>
  </div>;
}

function StudentFollowUp({ appointment, onSave, onCreateReferral, canWrite, onDirtyChange, busy }) {
  const initial = () => ({ note: appointment.note || '', nextAction: appointment.nextAction || '', returnDate: appointment.returnDate || '', returnTime: appointment.returnTime || '', returnResponsible: appointment.returnResponsible || 'Equipe NAE' });
  const [form, setForm] = useState(initial);
  const [referral, setReferral] = useState({ destination: 'Coordenação', context: '' });
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const dirty = useMemo(() => Object.entries(initial()).some(([key, value]) => form[key] !== value), [form, appointment]);
  useEffect(() => { onDirtyChange(Boolean(canWrite && dirty) || Boolean(referral.context.trim())); }, [canWrite, dirty, referral.context, onDirtyChange]);
  return <div className="student-follow-up-content">
    {canWrite ? <form className="student-follow-up-form" onSubmit={(event) => { event.preventDefault(); onSave?.(appointment, form); }}>
      <label className="field full">Síntese e combinados <span>*</span><textarea required rows="3" maxLength="4000" value={form.note} onChange={(event) => update('note', event.target.value)} placeholder="Registre os combinados pedagógicos necessários." /></label>
      <label className="field full">Próxima ação (opcional)<input maxLength="250" value={form.nextAction} onChange={(event) => update('nextAction', event.target.value)} placeholder="Ex.: Acompanhar a demanda" /></label>
      <label className="field">Data do retorno (opcional)<input type="date" value={form.returnDate} onChange={(event) => update('returnDate', event.target.value)} /></label>
      <label className="field">Horário do retorno (opcional)<input type="time" value={form.returnTime} onChange={(event) => update('returnTime', event.target.value)} /></label>
      <label className="field full">Responsável pelo retorno (opcional)<input maxLength="250" value={form.returnResponsible} onChange={(event) => update('returnResponsible', event.target.value)} /></label>
      <div className="form-actions"><button className="button primary" disabled={busy || !onSave}><Check size={16} />{busy ? 'Salvando…' : 'Salvar acompanhamento'}</button>{dirty && <small className="unsaved-hint" role="status">Alterações não salvas</small>}</div>
    </form> : <dl className="appointment-operational-data">
      <div className="full"><dt>Síntese e combinados</dt><dd>{appointment.note || 'Nenhum registro.'}</dd></div>
      <div className="full"><dt>Próxima ação</dt><dd>{appointment.nextAction || 'Não informada'}</dd></div>
      <div><dt>Retorno previsto</dt><dd>{appointment.returnDate ? `${dateLabel(appointment.returnDate, true)}${appointment.returnTime ? ` às ${appointment.returnTime}` : ''}` : 'Não informado'}</dd></div>
      <div><dt>Responsável pelo retorno</dt><dd>{appointment.returnResponsible || 'Não informado'}</dd></div>
    </dl>}
    {onCreateReferral && <form className="student-referral-form" onSubmit={(event) => { event.preventDefault(); onCreateReferral(appointment, referral, () => setReferral((current) => ({ ...current, context: '' }))); }}>
      <div className="panel-title-row"><h3>Registrar encaminhamento à Coordenação</h3><HelpButton topic="encaminhamentos">Ajuda</HelpButton></div>
      <label className="field">Setor destinatário<select value={referral.destination} onChange={(event) => setReferral((current) => ({ ...current, destination: event.target.value }))}>{['Coordenação', 'Coordenação do curso', 'Coordenação acadêmica'].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Motivo e contexto relevante <span>*</span><textarea required rows="2" maxLength="220" value={referral.context} onChange={(event) => setReferral((current) => ({ ...current, context: event.target.value }))} placeholder="Descreva a necessidade acadêmica." /></label>
      <button type="submit" className="button outline" disabled={busy || !referral.context.trim()}>Registrar encaminhamento</button>
    </form>}
    <section className="appointment-history"><h3>Histórico do acompanhamento</h3>{appointment.history?.length ? appointment.history.map((item) => <div className="timeline-entry" key={item.id}><div><strong>{moment(item.at)}</strong><span>{item.user}</span></div><p>{item.text}</p></div>) : <p className="muted-copy">Nenhum evento registrado.</p>}</section>
  </div>;
}

export function AppointmentForm({ students, date, initialStudentId = '', onSave, onCancel, busy }) {
  const [form, setForm] = useState({ studentId: initialStudentId, kind: '', date: date < todayISO() ? todayISO() : date, time: '', duration: '40', location: 'Sala do NAE' });
  const [slots, setSlots] = useState([]);
  const [slotError, setSlotError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setSlots([]); setSlotError(''); setLoading(true); setForm((current) => ({ ...current, time: '' }));
    if (!form.date) { setLoading(false); return () => controller.abort(); }
    api(`/api/appointments?date=${form.date}`, { signal: controller.signal }).then((items) => {
      if (controller.signal.aborted) return;
      const from = form.date === todayISO() ? nowTime() : '00:00';
      setSlots(availableTimes(items, form.duration).filter((slot) => slot >= from));
    }).catch((error) => { if (!controller.signal.aborted) setSlotError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [form.date, form.duration]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  return <form className="workspace-form-layout" onSubmit={(event) => { event.preventDefault(); onSave(form); }}>
    <div className="panel form-section">
      <div className="full panel-title-row"><h2>Dados do agendamento</h2><HelpButton topic="cadastro">Ajuda</HelpButton></div>
      <label className="field full">Estudante <span>*</span><select required value={form.studentId} onChange={(event) => update('studentId', event.target.value)}><option value="">Buscar por nome ou matrícula</option>{students.map((student) => <option value={student.id} key={student.id}>{student.name} • {student.enrollment}</option>)}</select></label>
      <label className="field">Motivo educacional (opcional)<select value={form.kind} onChange={(event) => update('kind', event.target.value)}><option value="">Selecionar motivo educacional</option>{reasons.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Responsável autorizado <span>*</span><input value="Equipe NAE" readOnly /></label>
      <label className="field">Data <span>*</span><input type="date" required min={todayISO()} value={form.date} onChange={(event) => update('date', event.target.value)} /></label>
      <label className="field">Horário <span>*</span><select required disabled={loading || Boolean(slotError) || !slots.length} value={form.time} onChange={(event) => update('time', event.target.value)}><option value="">{loading ? 'Carregando horários…' : slots.length ? 'Selecione um horário' : 'Sem horários livres'}</option>{slots.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Duração (opcional)<select value={form.duration} onChange={(event) => update('duration', event.target.value)}>{['30', '40', '50', '60'].map((item) => <option key={item} value={item}>{item} minutos</option>)}</select></label>
      <label className="field">Local (opcional)<input maxLength="120" value={form.location} onChange={(event) => update('location', event.target.value)} /></label>
      <div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy || loading || Boolean(slotError) || !form.time || !form.studentId}>{busy ? 'Salvando…' : 'Confirmar agendamento'}</button></div>
    </div>
    <aside className="availability-column">
      <section className="panel availability-side"><h2>Disponibilidade</h2><p>{dateLabel(form.date, true)} • {loading ? 'consultando horários…' : `${slots.length} ${slots.length === 1 ? 'horário livre' : 'horários livres'}`}</p>
        <div className="availability-slots">{slots.slice(0, 6).map((time) => <button type="button" key={time} aria-pressed={form.time === time} className={form.time === time ? 'selected' : ''} onClick={() => update('time', time)}>{time} – {endTime(time, form.duration)}</button>)}</div>
        {slotError && <p className="form-error" role="alert">{slotError}</p>}
        {!loading && !slots.length && !slotError && <p className="muted-copy">Nenhum horário disponível nesta data. Escolha outro dia.</p>}
      </section>
    </aside>
  </form>;
}

export function AppointmentDetail({ appointment, onStatus, onBack, onStudent, canWriteAppointments = false, busy }) {
  return <div className="detail-columns appointment-detail-columns">
    <section className="panel appointment-detail-main">
      <div className="panel-title-row"><h2>Dados do agendamento</h2><HelpButton topic="cadastro">Ajuda</HelpButton></div>
      <div className="appointment-summary"><h2>{appointment.student}</h2><p>{appointment.course} • {displayStudentPeriod(appointment.period)}</p><p>Matrícula {appointment.enrollment}</p></div>
      <dl className="appointment-operational-data">
        <div><dt>Data</dt><dd>{dateLabel(appointment.date, true)}</dd></div>
        <div><dt>Horário</dt><dd>{appointment.time}–{endTime(appointment.time, appointment.duration)}</dd></div>
        <div><dt>Responsável</dt><dd>{appointment.responsible || 'Não informado'}</dd></div>
        <div><dt>Local</dt><dd>{appointment.location || 'Não informado'}</dd></div>
        <div><dt>Motivo educacional</dt><dd>{appointment.kind || 'Acolhimento NAE'}</dd></div>
        <div><dt>Duração</dt><dd>{appointment.duration || 40} minutos</dd></div>
      </dl>
      <div className="form-actions"><button type="button" className="button primary" aria-label={`Abrir ficha do estudante ${appointment.student}`} onClick={onStudent}>Abrir ficha do estudante</button><button type="button" className="button outline" onClick={onBack}>Voltar à agenda</button></div>
    </section>
    <aside className="panel status-side"><h2>Situação do atendimento</h2>{canWriteAppointments ? <label className="field">Status atual<select disabled={busy} value={appointment.status} onChange={(event) => onStatus(appointment, event.target.value)}>{appointmentStatuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}</select></label> : <Pill value={appointment.status} />}</aside>
  </div>;
}
