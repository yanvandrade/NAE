import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, FileText, UsersRound } from 'lucide-react';
import { availableTimes } from '../lib/scheduling.js';
import { displayStudentPeriod } from '../lib/students.js';
import { HelpButton } from './Help.jsx';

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

export function Overview({ dashboard, date, setPage, onDetails, onReferral }) {
  const all = dashboard?.appointments || [];
  const scheduled = all.filter((item) => item.status === 'Agendado');
  const upcoming = scheduled.slice(0, 5);
  const refs = (dashboard?.referrals || []).filter((item) => item.status === 'Pendente');
  return <>
    <div className="metric-grid overview-metrics">
      <Metric title="Atendimentos hoje" value={dashboard?.today} caption={`${scheduled.length} agendados • ${all.length - scheduled.length} em outras etapas`} icon={CalendarDays} />
      <Metric title="Estudantes acompanhados" value={dashboard?.accompanied} caption="Neste semestre" icon={UsersRound} />
      <Metric title="Encaminhamentos pendentes" value={dashboard?.pending} caption="Pendentes de análise da Coordenação" icon={FileText} amber />
    </div>
    <div className="overview-grid">
      <section className="panel agenda-panel"><div className="panel-title-row"><div><h2>Próximos atendimentos</h2><p>{dateLabel(date)}</p></div><button className="button outline" onClick={() => setPage('agenda')}>Ver agenda</button></div>
        {upcoming.length ? <div className="table-wrap"><table><thead><tr><th>Horário</th><th>Estudante</th><th>Status</th><th>Ação</th></tr></thead><tbody>{upcoming.map((item) => <tr key={item.id}><td>{item.time}</td><td><strong className="person-name">{item.student}</strong><small className="person-sub">{item.course} • {displayStudentPeriod(item.period)}</small></td><td><Pill value={item.status} plain /></td><td><button className="text-action" onClick={() => onDetails(item)}>Ver atendimento <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>Não há próximos agendamentos para hoje.</Empty>}
        <div className="table-foot">Exibindo {upcoming.length} {upcoming.length === 1 ? 'próximo agendado' : 'próximos agendados'}</div>
      </section>
      <section className="panel referral-panel"><h2>Encaminhamentos<br />à Coordenação</h2><div className="referral-mini-list">{refs.slice(0, 2).map((item) => <button key={item.id} className="mini-referral" onClick={() => onReferral(item, 'referral')}><strong>{item.student}</strong><small>{item.course} • {item.subject.replace(/^Apoio para /, '').replace(/^./, (letter) => letter.toLocaleUpperCase('pt-BR'))}</small><span><FileText size={15} />Ver status e histórico</span></button>)}{!refs.length && <p className="muted-copy">Nenhum encaminhamento pendente de análise.</p>}</div><button className="button outline wide" onClick={() => setPage('referrals')}>Ver encaminhamentos</button></section>
    </div>
  </>;
}

export function Agenda({ date, setDate, appointments, dayAppointments = appointments, query, setQuery, statusFilter, setStatusFilter, onDetails }) {
  const [responsible, setResponsible] = useState('');
  const moveDate = (offset) => { const next = new Date(`${date}T12:00:00`); next.setDate(next.getDate() + offset); setDate(new Intl.DateTimeFormat('en-CA').format(next)); };
  const filtered = appointments.filter((item) => !responsible || item.responsible === responsible);
  const responsibles = [...new Set(dayAppointments.map((item) => item.responsible).filter(Boolean))];
  const free = nextFreeTime(dayAppointments, date);
  const filtersActive = Boolean(query || statusFilter !== 'Todos os status' || responsible);
  return <div className="agenda-page">
    <div className="agenda-filters">
      <div className="date-nav"><button className="icon-button" aria-label="Dia anterior" onClick={() => moveDate(-1)}><ChevronLeft size={17} /></button><button className="button primary" aria-pressed={date === todayISO()} onClick={() => setDate(todayISO())}>Hoje</button><button className="icon-button" aria-label="Próximo dia" onClick={() => moveDate(1)}><ChevronRight size={17} /></button></div>
      <label className="field">Período<input aria-label="Data" type="date" value={date} required onChange={(event) => { if (event.target.value) setDate(event.target.value); }} /></label>
      <label className="field">Responsável<select value={responsible} onChange={(event) => setResponsible(event.target.value)}><option value="">Toda a equipe</option>{responsibles.map((item) => <option key={item}>{item}</option>)}</select></label>
      <span className="agenda-day-label">Atendimentos do dia</span>
    </div>
    <section className="panel agenda-list"><div className="panel-title-row"><h2>{dayTitle(date)}</h2><details className="agenda-extra-filters" open={filtersActive || undefined}><summary>Buscar e filtrar</summary><label className="field">Buscar<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome ou matrícula" /></label><label className="field">Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>Todos os status</option>{appointmentStatuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}</select></label>{filtersActive && <button type="button" className="button outline" onClick={() => { setQuery(''); setStatusFilter('Todos os status'); setResponsible(''); }}>Limpar filtros</button>}</details></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Horário</th><th>Estudante</th><th>Responsável</th><th>Motivo educacional</th><th>Status</th><th>Ação</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td className="time-cell">{item.time}</td><td><strong className="person-name">{item.student}</strong><small className="person-sub">{item.course} • {displayStudentPeriod(item.period)}</small></td><td>{item.responsible}</td><td>{item.kind}</td><td><Pill value={item.status} plain /></td><td><button className="text-action" onClick={() => onDetails(item)}>Ver atendimento <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>{dayAppointments.length ? 'Nenhum atendimento corresponde aos filtros.' : 'Nenhum atendimento nesta data. Escolha outra data ou registre um novo atendimento.'}</Empty>}
      <p className="table-foot">Dados fictícios • acesso aos registros conforme autorização.</p>
    </section>
    <div className="info-banner"><div><strong>{filtered.length} {filtered.length === 1 ? 'atendimento' : 'atendimentos'} • {filtered.filter((item) => item.status === 'Agendado').length} agendados</strong><span>{free ? `Próximo horário livre: ${free}.` : date < todayISO() ? 'Data anterior • consulte o histórico dos atendimentos.' : 'Sem horários livres nesta data.'}</span></div></div>
  </div>;
}

export function Students({ students, allStudents = students, referrals = [], query, setQuery, courses, courseFilter, setCourseFilter, onDetails }) {
  const [status, setStatus] = useState('');
  const filtered = students.filter((student) => !status || student.status === status);
  return <div className="student-list-page"><div className="student-stats"><Metric title="Estudantes acompanhados" value={allStudents.length} caption="Neste semestre" /><Metric title="Com encaminhamento" value={new Set(referrals.map((item) => item.studentId)).size} caption="Estudantes neste ambiente" /><Metric title="Novos cadastros" value={allStudents.filter((student) => student.createdAt?.startsWith(todayISO().slice(0, 7))).length} caption="Neste mês" /></div>
    <section className="panel student-list-panel"><h2>Estudantes acompanhados</h2><div className="student-filters"><label className="field">Buscar<input aria-label="Buscar estudantes" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome ou matrícula" /></label><label className="field">Curso<select aria-label="Filtrar estudantes por curso" value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}>{courses.map((course) => <option key={course}>{course}</option>)}</select></label><label className="field">Situação<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option>{[...new Set(allStudents.map((student) => student.status))].map((item) => <option key={item}>{item}</option>)}</select></label></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Estudante</th><th>Curso / período / turma</th><th>Situação</th><th>Ação</th></tr></thead><tbody>{filtered.map((student) => <tr key={student.id}><td><strong className="person-name">{student.name}</strong><span className="student-enrollment">{student.enrollment}</span></td><td>{student.course} • {displayStudentPeriod(student.period)}<span className="student-class">Turma: {student.className || 'não informada'}{student.shift ? ` • ${student.shift}` : ''}</span></td><td>{student.status}</td><td><button className="text-action" onClick={() => onDetails(student)}>Abrir ficha <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>Nenhum estudante encontrado. Ajuste os filtros ou cadastre um estudante.</Empty>}
      <p className="table-foot">Exibindo {filtered.length} de {allStudents.length} • Página 1 de 1</p>
    </section>
  </div>;
}

export function StudentDetail({ student, appointments, referrals, onAppointment, onReferral, onRestricted, onAgenda }) {
  const historyRef = useRef(null);
  const referralRef = useRef(null);
  const history = [...appointments].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const welcomes = history.filter((item) => /acolhimento/i.test(`${item.kind} ${item.status}`));
  const [historyFilter, setHistoryFilter] = useState('all');
  const shownHistory = historyFilter === 'welcome' ? welcomes : history;
  const scrollTo = (ref, filter) => { if (filter) setHistoryFilter(filter); ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return <div className="student-record-page">
    <div className="student-quicklinks">{[{ label: 'Agenda', icon: CalendarDays, action: onAgenda }, { label: 'Acolhimentos', icon: UsersRound, action: () => scrollTo(historyRef, 'welcome') }, { label: 'Histórico', icon: Clock3, action: () => scrollTo(historyRef, 'all') }, { label: 'Encaminhamentos', icon: FileText, action: () => scrollTo(referralRef) }].map(({ label, icon: Icon, action }) => <button className="panel" key={label} onClick={action}><span><Icon size={22} /></span>{label}</button>)}</div>
    <div className="detail-columns student-detail-columns"><section className="panel profile-card"><h2>{student.name}</h2><Pill value={student.status} plain /><p className="profile-course">{student.course} • {displayStudentPeriod(student.period)}</p><p className="profile-enrollment">Matrícula {student.enrollment}</p>{(student.className || student.shift) && <div className="detail-info"><span>Turma / turno</span><strong>{[student.className, student.shift].filter(Boolean).join(' • ')}</strong></div>}<div className="detail-info"><span>Contato</span><strong>{student.email || 'E-mail não informado'}<br />{student.phone || 'Telefone não informado'}</strong></div><div className="detail-info"><span>Responsável</span><strong>{student.responsible || 'Equipe NAE'}</strong></div><p className="detail-caption">Acompanhamento educacional pelo NAE.</p><div className="profile-restricted"><h2>Registros restritos</h2><p>Requer autorização individual.</p><button className="button outline" onClick={onRestricted}>Consultar registros</button></div></section>
      <div className="detail-stack"><section className="panel" ref={historyRef}><div className="panel-title-row"><h2>{historyFilter === 'welcome' ? 'Acolhimentos registrados' : 'Histórico de atendimentos'}</h2>{historyFilter === 'welcome' && <button className="button outline" onClick={() => setHistoryFilter('all')}>Ver todo o histórico</button>}</div>{shownHistory.length ? <div className="table-wrap"><table><thead><tr><th>Data</th><th>Atendimento</th><th>Situação</th><th>Ação</th></tr></thead><tbody>{shownHistory.map((item) => <tr key={item.id}><td>{dateLabel(item.date, true)}</td><td>{item.kind}</td><td>{statusLabel(item.status)}</td><td><button className="text-action" onClick={() => onAppointment(item)}>Ver atendimento <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>{historyFilter === 'welcome' ? 'Nenhum acolhimento registrado para este estudante.' : 'Os atendimentos registrados aparecerão aqui.'}</Empty>}</section>
        <section className="panel" ref={referralRef}><h2>Encaminhamento à Coordenação</h2>{referrals.length ? <div className="linked-list">{referrals.map((item) => <article className="student-referral-item" key={item.id}><p>Motivo: {item.subject}</p><p className="section-hint">Apoio solicitado à {item.destination || 'Coordenação'}</p><span className={`status ${item.status === 'Pendente' ? 'amber' : 'blue'}`}>{item.status === 'Pendente' ? 'Pendente de análise' : item.status}</span><button className="button outline" onClick={() => onReferral(item)}>Ver encaminhamento</button></article>)}</div> : <p className="muted-copy">Nenhum encaminhamento registrado para este cadastro.</p>}</section></div>
    </div>
  </div>;
}

export function AppointmentForm({ students, date, initialStudentId = '', onSave, onCancel, busy }) {
  const [form, setForm] = useState({ studentId: initialStudentId, kind: '', date: date < todayISO() ? todayISO() : date, time: '', duration: '40', location: 'Sala do NAE', note: '' });
  const [slots, setSlots] = useState([]);
  const [slotError, setSlotError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setSlots([]); setSlotError(''); setLoading(true); setForm((current) => ({ ...current, time: '' }));
    if (!form.date) { setLoading(false); return () => controller.abort(); }
    fetch(`/api/appointments?date=${form.date}`, { signal: controller.signal }).then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error); return data; }).then((items) => {
      if (controller.signal.aborted) return;
      const from = form.date === todayISO() ? nowTime() : '00:00';
      setSlots(availableTimes(items, form.duration).filter((slot) => slot >= from));
    }).catch((error) => { if (!controller.signal.aborted) setSlotError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [form.date, form.duration]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const selected = students.find((student) => student.id === form.studentId);
  return <form className="workspace-form-layout" onSubmit={(event) => { event.preventDefault(); onSave(form); }}>
    <div className="panel form-section">
      <h2>Dados do agendamento</h2>
      <label className="field full">Estudante <span>*</span><select required value={form.studentId} onChange={(event) => update('studentId', event.target.value)}><option value="">Buscar por nome ou matrícula</option>{students.map((student) => <option value={student.id} key={student.id}>{student.name} • {student.enrollment}</option>)}</select></label>
      <label className="field">Motivo educacional (opcional)<select value={form.kind} onChange={(event) => update('kind', event.target.value)}><option value="">Selecionar motivo educacional</option>{reasons.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Responsável autorizado <span>*</span><input value="Equipe NAE" readOnly /></label>
      <label className="field">Data <span>*</span><input type="date" required min={todayISO()} value={form.date} onChange={(event) => update('date', event.target.value)} /></label>
      <label className="field">Horário <span>*</span><select required disabled={loading || Boolean(slotError) || !slots.length} value={form.time} onChange={(event) => update('time', event.target.value)}><option value="">{loading ? 'Carregando horários…' : slots.length ? 'Selecione um horário' : 'Sem horários livres'}</option>{slots.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Duração (opcional)<select value={form.duration} onChange={(event) => update('duration', event.target.value)}>{['30', '40', '50', '60'].map((item) => <option key={item} value={item}>{item} minutos</option>)}</select></label>
      <label className="field">Local (opcional)<input maxLength="120" value={form.location} onChange={(event) => update('location', event.target.value)} /></label>
      <label className="field full">Observação para a equipe (opcional)<input maxLength="4000" value={form.note} onChange={(event) => update('note', event.target.value)} placeholder="Informe apenas dados necessários ao agendamento." /></label>
      <p className="form-disclaimer full">* Campos essenciais para o agendamento</p>
      <div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy || loading || Boolean(slotError) || !form.time || !form.studentId}>{busy ? 'Salvando…' : 'Confirmar agendamento'}</button></div>
    </div>
    <aside className="availability-column">
      <section className="panel availability-side"><h2>Disponibilidade</h2><p>{dateLabel(form.date, true)} • {loading ? 'consultando horários…' : `${slots.length} ${slots.length === 1 ? 'horário livre' : 'horários livres'}`}</p>
        <div className="availability-slots">{slots.slice(0, 6).map((time) => <button type="button" key={time} aria-pressed={form.time === time} className={form.time === time ? 'selected' : ''} onClick={() => update('time', time)}>{time} – {endTime(time, form.duration)}</button>)}</div>
        {slotError && <p className="form-error" role="alert">{slotError}</p>}
        {!loading && !slots.length && !slotError && <p className="muted-copy">Nenhum horário disponível nesta data. Escolha outro dia.</p>}
        <div className="info-box blue-box availability-validate"><strong>Disponibilidade a validar</strong><HelpButton topic="cadastro">Agendamento e disponibilidade</HelpButton></div>
        <div className="info-box blue-box"><strong>Próxima etapa</strong><p>Acolhimento sem laudo obrigatório.</p><p>Acompanhamento no registro autorizado.</p><small>{selected ? `${selected.name} • ${form.time ? `${dateLabel(form.date, true)} às ${form.time}` : 'escolha um horário'}` : 'Dados fictícios • sem envio de confirmação ao estudante.'}</small></div>
      </section>
    </aside>
  </form>;
}

export function AppointmentDetail({ appointment, referrals = [], onStatus, onSave, onBack, onRestricted, onCreateReferral, onReferral, busy }) {
  const initial = () => ({ note: appointment.note || '', nextAction: appointment.nextAction || '', returnDate: appointment.returnDate || '', returnTime: appointment.returnTime || '', returnResponsible: appointment.returnResponsible || 'Equipe NAE' });
  const [form, setForm] = useState(initial);
  const [referral, setReferral] = useState({ destination: 'Coordenação', context: '' });
  useEffect(() => { setForm(initial()); }, [appointment.id]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const dirty = useMemo(() => Object.entries(initial()).some(([key, value]) => form[key] !== value), [form, appointment]);
  const history = appointment.history || [];
  const linked = referrals.filter((item) => item.studentId === appointment.studentId);
  return <form className="detail-columns appointment-detail-columns appointment-editor" onSubmit={(event) => { event.preventDefault(); onSave(appointment, form); }}>
    <section className="panel appointment-detail-main">
      <div className="appointment-summary"><h2>{appointment.student}</h2><p>{appointment.course} • {displayStudentPeriod(appointment.period)} <span className="sep">│</span> Matrícula {appointment.enrollment}</p><strong>{dateLabel(appointment.date, true)} • {appointment.time}–{endTime(appointment.time, appointment.duration)} • {appointment.location}</strong><p>Responsável: {appointment.responsible} <span className="sep">│</span> Motivo: {appointment.kind}</p></div>
      <div className="info-box blue-box appointment-note"><h2>Registro do acompanhamento educacional</h2><label className="field">Síntese e combinados <span>*</span><textarea required rows="3" maxLength="4000" value={form.note} onChange={(event) => update('note', event.target.value)} placeholder="Registre os combinados pedagógicos necessários." /></label></div>
      <section className="appointment-referral-section">
        <h2>Encaminhamento à Coordenação (opcional)</h2>
        <label className="field">Setor destinatário<select value={referral.destination} onChange={(event) => setReferral((current) => ({ ...current, destination: event.target.value }))}>{['Coordenação', 'Coordenação do curso', 'Coordenação acadêmica'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="field">Motivo e contexto relevante<input maxLength="220" value={referral.context} onChange={(event) => setReferral((current) => ({ ...current, context: event.target.value }))} placeholder={`Solicitação de apoio: ${appointment.kind.toLocaleLowerCase('pt-BR')}.`} /></label>
        <p className="section-hint">{linked.length ? `${linked.length} ${linked.length === 1 ? 'encaminhamento registrado' : 'encaminhamentos registrados'} para este estudante • ` : ''}Pendente de análise • sem envio ou retorno pelo sistema.</p>
        <div className="appointment-referral-actions"><button type="button" className="button outline" disabled={busy} onClick={() => onCreateReferral(appointment, { ...referral, context: referral.context.trim() || `Solicitação de apoio: ${appointment.kind.toLocaleLowerCase('pt-BR')}.` }, () => setReferral((current) => ({ ...current, context: '' })))}>Registrar encaminhamento</button>{linked[0] && <button type="button" className="text-action" onClick={() => onReferral(linked[0])}>Ver encaminhamento <ArrowRight size={15} /></button>}</div>
      </section>
      <div className="info-box blue-box appointment-history"><h2>Histórico do acompanhamento</h2>{history.length ? history.map((item) => <div className="timeline-entry" key={item.id}><div><strong>{moment(item.at)}</strong><span>{item.user}</span></div><p>{item.text}</p></div>) : <p className="muted-copy">Nenhum evento registrado.</p>}</div>
      <div className="form-actions"><button className="button primary" disabled={busy}><Check size={16} />{busy ? 'Salvando…' : 'Salvar registro'}</button><button type="button" className="button outline" onClick={onBack}>Voltar à agenda</button>{dirty && <small className="unsaved-hint">Alterações não salvas</small>}</div>
    </section>
    <aside className="panel status-side">
      <h2>Acompanhamento</h2>
      <label className="field">Status atual <span>*</span><select disabled={busy} value={appointment.status} onChange={(event) => onStatus(appointment, event.target.value)}>{appointmentStatuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}</select></label>
      <div className="info-box blue-box next-action-fields"><h2>Próxima ação</h2><label className="field">Ação (opcional)<input maxLength="250" value={form.nextAction} onChange={(event) => update('nextAction', event.target.value)} placeholder="Ex.: Acompanhar a demanda" /></label><div className="field"><span className="field-label">Data e horário do retorno (opcional)</span><div className="return-inputs"><input type="date" aria-label="Data do retorno" value={form.returnDate} onChange={(event) => update('returnDate', event.target.value)} /><input type="time" aria-label="Horário do retorno" value={form.returnTime} onChange={(event) => update('returnTime', event.target.value)} /></div></div><label className="field">Responsável pelo retorno (opcional)<input maxLength="250" value={form.returnResponsible} onChange={(event) => update('returnResponsible', event.target.value)} /></label></div>
      <h2>Registros autorizados</h2>
      <button type="button" className="button outline" onClick={onRestricted}>Ver registros autorizados</button>
      <p className="section-hint">Uso interno, com autorização individual. Sem acesso docente.</p>
      <p className="section-hint">À docência, apenas orientações autorizadas pela Coordenação.</p>
      <p className="section-hint">Dados fictícios • alterações registradas na Auditoria.</p>
    </aside>
  </form>;
}
