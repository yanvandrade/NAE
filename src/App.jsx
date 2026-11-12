import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Modal from './components/Modal.jsx';
import AuthFlow from './components/AuthFlow.jsx';
import Informatives from './components/Informatives.jsx';
import Referrals, { ReferralDetail } from './components/Referrals.jsx';
import { AdminPage, AuditPage } from './components/Administration.jsx';
import StudentForm from './components/StudentForm.jsx';
import { Agenda, AppointmentDetail, AppointmentForm, Overview, StudentDetail, Students, appointmentStatuses, statusLabel } from './components/WorkspacePages.jsx';
import RestrictedRecords from './components/RestrictedRecords.jsx';
import { HelpCenter } from './components/Help.jsx';
import { displayStudentPeriod, hasStudentPeriod } from './lib/students.js';
import {
  Accessibility, Activity, ArrowLeft, ArrowRight, Bell, CalendarDays, Check, ChevronDown, ChevronLeft,
  ChevronRight, CircleHelp, Clock3, FileText, LayoutDashboard, Menu, Plus, Search,
  ShieldCheck, SlidersHorizontal, UsersRound, X, ChartNoAxesCombined, Eye, CheckCircle2,
  Settings, ScrollText, UserRound,
} from 'lucide-react';

const navItems = [
  { id: 'overview', label: 'Visão geral', icon: LayoutDashboard },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'students', label: 'Estudantes', icon: UsersRound },
  { id: 'referrals', label: 'Encaminhamentos à Coordenação', icon: FileText },
  { id: 'informatives', label: 'Criar informativo', icon: Plus },
  { id: 'reports', label: 'Relatórios', icon: ChartNoAxesCombined },
  { id: 'admin', label: 'Administração', icon: Settings },
  { id: 'audit', label: 'Auditoria', icon: ScrollText },
];
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const formatDate = (value, options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => {
  if (!value) return '—';
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR', options).format(parsed);
};
const dateShort = (value) => formatDate(value, { day: '2-digit', month: '2-digit', year: 'numeric' });
const cx = (...values) => values.filter(Boolean).join(' ');

async function api(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await response.json().catch(() => { throw new Error('O servidor não respondeu corretamente. Tente novamente.'); });
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  return data;
}

function Status({ value }) {
  const palette = {
    'Agendado': 'blue', 'Em acolhimento': 'amber', 'Em acompanhamento': 'blue',
    'Enc. registrado': 'green', 'Concluído': 'green', 'Novo cadastro': 'violet',
    'Pendente': 'amber', 'Visualizado': 'blue', 'Remarcado': 'slate',
  };
  return <span className={cx('status', palette[value] || 'slate')}><i />{value}</span>;
}

function App() {
  const [authView, setAuthView] = useState('login');
  const [demoProfile, setDemoProfile] = useState('Atendimento NAE');
  const [page, setPage] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [students, setStudents] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [allAppointments, setAllAppointments] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [date, setDate] = useState(todayISO());
  const dateRef = useRef(date);
  dateRef.current = date;
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos os status');
  const [courseFilter, setCourseFilter] = useState('Todos os cursos');
  const [showReferralForm, setShowReferralForm] = useState(false);
  const [referralDraft, setReferralDraft] = useState(null);
  const [modal, setModal] = useState('');
  const [appointmentStudentId, setAppointmentStudentId] = useState('');
  const [formOrigin, setFormOrigin] = useState({ page: 'overview', selected: null });
  const [helpOpen, setHelpOpen] = useState(false);
  const [menu, setMenu] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailTrail, setDetailTrail] = useState([]);
  const detailOrigin = detailTrail[0] || { page: 'overview', selected: null };
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [dataError, setDataError] = useState('');
  const refreshVersion = useRef(0);

  const refresh = useCallback(async (signal) => {
      const version = ++refreshVersion.current;
      const requestedDate = dateRef.current;
      const [d, s, a, all, r] = await Promise.all([
        api('/api/dashboard', { signal }), api('/api/students', { signal }), api(`/api/appointments?date=${requestedDate}`, { signal }), api('/api/appointments', { signal }), api('/api/referrals', { signal }),
      ]);
      if (signal?.aborted || version !== refreshVersion.current || requestedDate !== dateRef.current) return;
      setDashboard(d); setStudents(s); setAppointments(a); setAllAppointments(all); setReferrals(r);
      setDataError('');
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal).catch((error) => { if (!controller.signal.aborted) setDataError(error.message); });
    return () => controller.abort();
  }, [date, refresh]);
  useEffect(() => { document.body.classList.remove('menu-open'); }, [page, authView]);
  useEffect(() => {
    const closeMenu = (event) => { if (event.key === 'Escape') { document.body.classList.remove('menu-open'); setMenu(''); } };
    window.addEventListener('keydown', closeMenu);
    return () => { window.removeEventListener('keydown', closeMenu); document.body.classList.remove('menu-open'); };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  const courses = useMemo(() => ['Todos os cursos', ...new Set(students.map((s) => s.course))], [students]);
  const visibleStudents = useMemo(() => students.filter((s) => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    return (!q || `${s.name} ${s.enrollment} ${s.course}`.toLocaleLowerCase('pt-BR').includes(q)) && (courseFilter === 'Todos os cursos' || s.course === courseFilter);
  }), [students, query, courseFilter]);
  const visibleAppointments = useMemo(() => appointments.filter((a) =>
    (statusFilter === 'Todos os status' || a.status === statusFilter) &&
    (!query || `${a.student} ${a.enrollment} ${a.course}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))
  ), [appointments, statusFilter, query]);

  const withBusy = async (action, success) => {
    if (busy) return;
    setBusy(true);
    let saved = false;
    try { await action(); saved = true; setModal(''); await refresh(); setToast(success); }
    catch (error) {
      if (saved) setDataError(error.message);
      setToast(saved ? 'Registro salvo. Não foi possível atualizar a lista; tente recarregar os dados.' : error.message);
    }
    finally { setBusy(false); }
  };
  const saveStudent = (form) => withBusy(async () => {
    await api('/api/students', { method: 'POST', body: JSON.stringify(form) });
    setPage('students'); setSelected(null); setQuery(''); setCourseFilter('Todos os cursos');
  }, 'Estudante cadastrado. Dados demonstrativos salvos neste ambiente.');
  const updateStudent = (form) => withBusy(async () => {
    const updated = await api(`/api/students/${selected.id}`, { method: 'PATCH', body: JSON.stringify(form) });
    setSelected((current) => current?.id === updated.id && current.detailType === 'student' ? { ...current, ...updated } : current);
  }, 'Ficha do estudante atualizada.');
  const saveAppointment = (form) => withBusy(async () => {
    await api('/api/appointments', { method: 'POST', body: JSON.stringify(form) });
    setDate(form.date); setPage(formOrigin.page); setSelected(formOrigin.selected);
  }, 'Atendimento adicionado à agenda demonstrativa.');
  const saveReferral = (form) => withBusy(async () => {
    await api(referralDraft?.id ? `/api/referrals/${referralDraft.id}` : '/api/referrals', { method: referralDraft?.id ? 'PATCH' : 'POST', body: JSON.stringify(form) });
    setShowReferralForm(false);
  }, 'Encaminhamento registrado localmente. Nenhuma mensagem foi enviada.');
  const changeAppointmentStatus = (item, status) => withBusy(async () => {
    const updated = await api(`/api/appointments/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setSelected((current) => current?.id === item.id ? { ...current, ...updated } : current);
  }, 'Status do atendimento atualizado.');
  const changeReferralStatus = (item, status) => withBusy(async () => {
    const updated = await api(`/api/referrals/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setSelected((current) => current?.id === item.id ? { ...current, ...updated } : current);
  }, 'Status demonstrativo atualizado. Nenhuma mensagem foi enviada.');
  const saveAppointmentRecord = (item, form) => withBusy(async () => {
    const updated = await api(`/api/appointments/${item.id}`, { method: 'PATCH', body: JSON.stringify(form) });
    setSelected((current) => current?.id === item.id ? { ...current, ...updated } : current);
  }, 'Registro do acompanhamento salvo.');
  const createReferralFromAppointment = (item, values, done) => withBusy(async () => {
    const student = students.find((entry) => entry.id === item.studentId);
    await api('/api/referrals', { method: 'POST', body: JSON.stringify({ studentId: item.studentId, className: student?.className || '', subject: item.kind, destination: values.destination, context: values.context.trim() }) });
    if (!['Enc. registrado', 'Concluído'].includes(item.status)) {
      const updated = await api(`/api/appointments/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'Enc. registrado' }) });
      setSelected((current) => current?.id === item.id ? { ...current, ...updated } : current);
    }
    done?.();
  }, 'Encaminhamento registrado como pendente de análise. Nenhuma mensagem foi enviada.');
  const navigate = (id) => { setPage(id); setSelected(null); setDetailTrail([]); setQuery(''); setStatusFilter('Todos os status'); setCourseFilter('Todos os cursos'); setShowReferralForm(false); setMenu(''); document.body.classList.remove('menu-open'); window.scrollTo({ top: 0 }); };
  const notifications = (() => {
    const items = [];
    const scheduled = (dashboard?.appointments || []).filter((item) => item.status === 'Agendado');
    scheduled.forEach((item) => items.push({ key: item.id, title: `${item.time} • ${item.student}`, text: `Atendimento agendado hoje • ${item.kind}`, action: () => openDetails(item, 'appointment') }));
    referrals.filter((item) => item.status === 'Pendente').slice(0, 3).forEach((item) => items.push({ key: item.id, title: `${item.student} • pendente de análise`, text: item.subject, action: () => openDetails(item, 'referral') }));
    return items;
  })();
  const startAppointment = (studentId = '') => { setFormOrigin({ page, selected }); if (page !== 'agenda') setDate(todayISO()); setAppointmentStudentId(studentId); setPage('new-appointment'); };
  const beginReferral = (draft = null) => { setReferralDraft(draft); setShowReferralForm(true); setPage('referrals'); };
  const startStudent = () => { setFormOrigin({ page, selected }); setPage('new-student'); };
  const cancelForm = () => { setPage(formOrigin.page); setSelected(formOrigin.selected); };

  const openDetails = (item, detailType = 'appointment') => {
    const origin = { page, selected: page === 'detail' ? selected : null };
    setDetailTrail((trail) => page === 'detail' ? [...trail, origin] : [origin]);
    setSelected({ ...item, detailType }); setModal(''); setPage('detail');
  };
  const goBackFromDetail = () => {
    const previous = detailTrail.at(-1) || { page: 'overview', selected: null };
    setDetailTrail((trail) => trail.slice(0, -1));
    const collections = { appointment: allAppointments, student: students, restricted: students, referral: referrals };
    const restored = previous.selected;
    const latest = collections[restored?.detailType]?.find((item) => item.id === restored.id);
    setSelected(restored ? { ...restored, ...latest } : null); setPage(previous.page);
  };
  const detailTitle = selected?.detailType === 'student' ? 'Ficha do estudante' : selected?.detailType === 'restricted' ? 'Registros restritos' : selected?.detailType === 'referral' ? 'Detalhe do encaminhamento' : 'Detalhe do atendimento';
  const title = page === 'new-appointment' ? 'Novo atendimento' : page === 'new-student' ? 'Cadastrar estudante' : page === 'detail' ? detailTitle : page === 'referrals' && showReferralForm ? 'Registrar encaminhamento' : navItems.find((n) => n.id === page)?.label || 'Visão geral';

  if (authView) return <AuthFlow view={authView} setView={setAuthView} onComplete={(profile) => { setDemoProfile(profile); setAuthView(''); }} onExit={() => setAuthView('login')} />;

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Pular para o conteúdo principal</a>
    <aside className="sidebar">
      <button className="brand" onClick={() => navigate('overview')} aria-label="Ir para visão geral">
        <span className="brand-symbol"><UsersRound size={18} /></span>
        <span><strong>NAE</strong><small>Acolher. Orientar. Incluir.</small></span>
      </button>
      <div className="nav-caption">{['admin', 'audit'].includes(page) ? 'GESTÃO DE ACESSO' : 'ESPAÇO DE GESTÃO'}</div>
      <nav aria-label="Navegação principal">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={cx('nav-link', (page === id || (page === 'detail' && detailOrigin.page === id) || (page === 'new-appointment' && id === 'agenda') || (page === 'new-student' && id === 'students')) && 'active')} aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>
          <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
        </button>)}
      </nav>
      <div className="sidebar-bottom"><button className="nav-link help-link" onClick={() => { setHelpOpen(true); document.body.classList.remove('menu-open'); }}><CircleHelp size={17} /><span>Ajuda e suporte</span></button>
        <div className="institution"><strong>UNINASSAU</strong><span>Aracaju · 2026.2</span></div></div>
    </aside>

    <main className="main-column" id="main-content" tabIndex="-1">
      <header className="topbar">
        <button className="mobile-menu icon-button" aria-label="Abrir menu" onClick={() => document.body.classList.toggle('menu-open')}><Menu size={19} /></button>
        <span className="topbar-org">Núcleo de Apoio ao Estudante</span>
        {['admin', 'audit'].includes(page) ? <div className="audit-session-label"><ShieldCheck size={15}/>Equipe NAE</div> : <div className="topbar-actions">
          <div className="topbar-popover-anchor"><button className={cx('icon-button notification', notifications.length && 'has-badge')} aria-label={`Notificações: ${notifications.length}`} aria-expanded={menu === 'notifications'} onClick={() => setMenu(menu === 'notifications' ? '' : 'notifications')}><Bell size={17} />{notifications.length > 0 && <span className="notification-badge">{notifications.length}</span>}</button>
            {menu === 'notifications' && <div className="topbar-popover" role="dialog" aria-label="Notificações"><strong className="popover-title">Notificações</strong>{notifications.length ? <ul>{notifications.map((item) => <li key={item.key}><button onClick={() => { setMenu(''); item.action(); }}><strong>{item.title}</strong><small>{item.text}</small></button></li>)}</ul> : <p>Nenhuma pendência para hoje.</p>}<small className="popover-foot">Avisos internos • sem envio de e-mail ou WhatsApp.</small></div>}
          </div>
          <span className="avatar" aria-hidden="true">N</span>
          <div className="topbar-popover-anchor"><button className="profile-button" aria-expanded={menu === 'profile'} onClick={() => setMenu(menu === 'profile' ? '' : 'profile')}><span><strong>Equipe NAE</strong><small>{demoProfile}</small></span><ChevronDown size={15} /></button>
            {menu === 'profile' && <div className="topbar-popover profile-popover" role="menu"><span className="popover-title">Usuário NAE 01<small>{demoProfile} • sessão demonstrativa</small></span><button role="menuitem" onClick={() => { setMenu(''); setAuthView('profiles'); }}>Trocar perfil</button><button role="menuitem" onClick={() => { setMenu(''); setHelpOpen(true); }}>Ajuda e suporte</button><button role="menuitem" className="danger" onClick={() => { setMenu(''); setPage('overview'); setAuthView('login'); }}>Sair da sessão</button></div>}
          </div>
        </div>}
      </header>
      <div className="content">
        {dataError && <div className="data-error" role="alert"><span>{dataError}</span><button className="button outline" onClick={() => refresh().catch((error) => setDataError(error.message))}>Tentar novamente</button></div>}
        {!dashboard && !dataError && <p role="status">Carregando registros…</p>}
        <div className="page-heading" hidden={['informatives', 'admin', 'audit'].includes(page) || (page === 'detail' && selected?.detailType === 'restricted')}>
          <div><h1>{page === 'overview' ? 'Visão geral' : title}</h1><p>{pageDescription(page, showReferralForm, selected)}</p></div>
          <div className="heading-actions">{(page === 'overview' || page === 'agenda') && <button className="button primary" onClick={() => { startAppointment(); }}><Plus size={16} />Novo atendimento</button>}{page === 'students' && <button className="button primary" onClick={() => startStudent()}><Plus size={16} />Cadastrar estudante</button>}{page === 'referrals' && (showReferralForm ? <button className="button outline" onClick={() => setShowReferralForm(false)}><ArrowLeft size={15} />Voltar aos encaminhamentos</button> : <button className="button primary" onClick={() => beginReferral()}><Plus size={16} />Registrar encaminhamento</button>)}{page === 'detail' && <>{selected?.detailType === 'student' && <><button className="button outline" onClick={() => setModal('edit-student')}>Editar cadastro</button><button className="button primary" onClick={() => { startAppointment(selected.id); }}><Plus size={16} />Novo atendimento</button></>}{selected?.detailType === 'appointment' && <button className="button primary" onClick={() => { const student = students.find((item) => item.id === selected.studentId); if (student) openDetails(student, 'student'); }}>Abrir ficha do estudante</button>}<button className="button outline" onClick={goBackFromDetail}><ArrowLeft size={15} />Voltar</button></>}</div>
        </div>
        {page === 'overview' && <Overview dashboard={dashboard} date={todayISO()} setPage={(nextPage) => { if (nextPage === 'agenda') setDate(todayISO()); setPage(nextPage); }} onDetails={openDetails} onReferral={openDetails} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} />}
        {page === 'agenda' && <Agenda date={date} setDate={setDate} appointments={visibleAppointments} dayAppointments={appointments} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} onDetails={openDetails} onStatus={changeAppointmentStatus} />}
        {page === 'students' && <Students students={visibleStudents} allStudents={students} referrals={referrals} query={query} setQuery={setQuery} courses={courses} courseFilter={courseFilter} setCourseFilter={setCourseFilter} onDetails={(x) => openDetails(x, 'student')} />}
        {page === 'referrals' && <Referrals initialReferral={referralDraft} referrals={referrals} students={students} showForm={showReferralForm} onSave={saveReferral} busy={busy} onCancel={() => setShowReferralForm(false)} onDetails={(x) => openDetails(x, 'referral')} onStatus={changeReferralStatus} />}
        {page === 'reports' && <Reports students={students} appointments={allAppointments} referrals={referrals} onNavigate={setPage} />}
        {page === 'informatives' && <Informatives students={students} />}
        {page === 'admin' && <AdminPage onNotify={setToast} />}
        {page === 'audit' && <AuditPage />}
        {page === 'detail' && selected?.detailType === 'student' && <StudentDetail student={selected} appointments={allAppointments.filter((a) => a.studentId === selected.id)} referrals={referrals.filter((r) => r.studentId === selected.id)} onAppointment={(a) => openDetails(a, 'appointment')} onReferral={(r) => openDetails(r, 'referral')} onRestricted={() => openDetails(selected, 'restricted')} onAgenda={() => { setDate(todayISO()); navigate('agenda'); }} />}
        {page === 'detail' && selected?.detailType === 'restricted' && <RestrictedRecords key={selected.id} student={selected} notify={setToast} onBack={goBackFromDetail} onReferrals={() => { setPage('referrals'); setSelected(null); setDetailTrail([]); setShowReferralForm(false); }} />}
        {page === 'detail' && selected?.detailType === 'appointment' && <AppointmentDetail key={selected.id} appointment={selected} referrals={referrals} onStatus={changeAppointmentStatus} onSave={saveAppointmentRecord} busy={busy} onBack={() => { setDate(selected.date); setPage('agenda'); setSelected(null); setDetailTrail([]); }} onRestricted={() => { const student = students.find((item) => item.id === selected.studentId); if (student) openDetails(student, 'restricted'); }} onCreateReferral={createReferralFromAppointment} onReferral={(item) => openDetails(item, 'referral')} />}
        {page === 'detail' && selected?.detailType === 'referral' && <ReferralDetail referral={selected} onStudent={() => { const student = students.find((s) => s.id === selected.studentId); if (student) openDetails(student, 'student'); }} onStatus={changeReferralStatus} busy={busy} onEdit={() => beginReferral(selected)} onBack={() => { setPage('referrals'); setSelected(null); setDetailTrail([]); }} />}
        {page === 'new-appointment' && <AppointmentForm students={students} date={date} initialStudentId={appointmentStudentId} onSave={saveAppointment} onCancel={cancelForm} busy={busy} />}
        {page === 'new-student' && <StudentForm layout="page" courses={courses.slice(1)} onSave={saveStudent} onCancel={cancelForm} busy={busy} />}
      </div>
    </main>
    {modal === 'edit-student' && selected?.detailType === 'student' && <Modal title="Editar cadastro do estudante" subtitle="Mantenha os dados acadêmicos da ficha completos e atualizados." onClose={() => setModal('')}><StudentForm student={selected} courses={courses.slice(1)} onSave={updateStudent} onCancel={() => setModal('')} busy={busy} /></Modal>}
    {helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}
    {menu && <div className="popover-scrim" onClick={() => setMenu('')} />}
    {toast && <div className="toast" role="status"><CheckCircle2 size={17} />{toast}<button aria-label="Fechar aviso" onClick={() => setToast('')}><X size={16} /></button></div>}
    <div className="mobile-scrim" onClick={() => document.body.classList.remove('menu-open')} />
  </div>;
}

function pageDescription(page, showReferralForm = false, selected = null) {
  if (page === 'new-appointment') return 'Agenda / Novo atendimento';
  if (page === 'new-student') return 'Estudantes / Cadastro para acompanhamento';
  if (page === 'referrals' && showReferralForm) return 'Encaminhamentos à Coordenação / Novo registro';
  if (page === 'detail' && selected?.detailType === 'student') return `Estudantes / ${selected.name}`;
  if (page === 'detail' && selected?.detailType === 'restricted') return `Estudantes / ${selected.name} / Registros restritos`;
  if (page === 'detail' && selected?.detailType === 'appointment') return `Agenda / Atendimento de ${selected.student}`;
  if (page === 'detail' && selected?.detailType === 'referral') return `Encaminhamentos / ${selected.student}`;
  return ({
    overview: 'Agenda, estudantes e encaminhamentos. Dados fictícios • sem operações reais.',
    agenda: 'Consulte horários e acompanhe os atendimentos da equipe.',
    students: 'Consulte estudantes acompanhados. Uso interno do NAE • dados fictícios.',
    referrals: 'O NAE registra e acompanha; a Coordenação define a orientação final.',
    reports: 'Acompanhe atendimentos e encaminhamentos por período.',
    admin: 'Consulte os perfis e a proposta de permissões do sistema.',
    audit: 'Consulte eventos ilustrativos de ações administrativas, sem conteúdo sensível.',
  })[page];
}

function Metric({ title, value, caption, icon: Icon, tone }) {
  return <div className="metric-card"><div><span>{title}</span><strong>{value}</strong><small>{caption}</small></div><span className={cx('metric-icon', tone)}><Icon size={17} /></span></div>;
}

function Reports({ students, appointments, referrals, onNavigate }) {
  const monthNow = todayISO().slice(0, 7);
  const [draft, setDraft] = useState({ month: monthNow, course: '', period: '', status: '', responsible: '' });
  const [filters, setFilters] = useState({ month: monthNow, course: '', period: '', status: '', responsible: '' });
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const filtered = appointments.filter((a) => (!filters.month || a.date?.startsWith(filters.month)) && (!filters.course || a.course === filters.course) && (!filters.period || a.period === filters.period) && (!filters.status || a.status === filters.status) && (!filters.responsible || a.responsible === filters.responsible));
  const studentIds = new Set(filtered.map((a) => a.studentId));
  const reportReferrals = referrals.filter((r) => (!filters.month || r.createdAt?.startsWith(filters.month)) && (!filters.course || r.course === filters.course) && (!filters.period || students.find((student) => student.id === r.studentId)?.period === filters.period) && ((!filters.status && !filters.responsible) || studentIds.has(r.studentId)));
  const weekCounts = [1, 2, 3, 4, 5].map((week) => ({ week, count: filtered.filter((a) => Math.ceil(Number(a.date?.slice(8, 10)) / 7) === week).length }));
  const maxWeek = Math.max(1, ...weekCounts.filter((item) => item.week < 5 || item.count > 0).map((x) => x.count));
  const noResults = filtered.length === 0 && reportReferrals.length === 0;
  const courses = [...new Set(students.map((s) => s.course))].sort();
  const periods = [...new Set(students.map((s) => s.period).filter(hasStudentPeriod))].sort();
  const responsibles = [...new Set(appointments.map((a) => a.responsible).filter(Boolean))].sort();
  return <div className="report-page">
    <form className="report-filters" onSubmit={(e) => { e.preventDefault(); setFilters(draft); }}>
      <label className="field">Período<input type="month" value={draft.month} onChange={(e) => update('month', e.target.value)} /></label>
      <label className="field">Curso<select value={draft.course} onChange={(e) => update('course', e.target.value)}><option value="">Todos os cursos</option>{courses.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Responsável pelo atendimento<select value={draft.responsible} onChange={(e) => update('responsible', e.target.value)}><option value="">Toda a equipe</option>{responsibles.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Turma / período<select value={draft.period} onChange={(e) => update('period', e.target.value)}><option value="">Todas as turmas</option>{periods.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Status do atendimento<select value={draft.status} onChange={(e) => update('status', e.target.value)}><option value="">Todos os status</option>{appointmentStatuses.map((x) => <option key={x} value={x}>{statusLabel(x)}</option>)}</select></label>
      <div className="report-filter-actions"><span>Filtros aplicados localmente aos dados demonstrativos.</span><button className="button primary"><SlidersHorizontal size={15} />Aplicar filtros</button></div>
    </form>
    <div className="metric-grid report-metrics"><Metric title="Atendimentos registrados" value={filtered.length} caption="No período selecionado" icon={CalendarDays} tone="blue" /><Metric title="Estudantes acompanhados" value={studentIds.size} caption="Com atendimento no período" icon={UsersRound} tone="blue" /><Metric title="Encaminhamentos registrados" value={reportReferrals.length} caption={`${reportReferrals.filter((r) => r.status === 'Pendente').length} pendentes · dados fictícios`} icon={FileText} tone="amber" /></div>
    {noResults ? <section className="panel report-empty"><Empty title="Nenhum dado no período" text="Ajuste o período, curso, turma ou status para refinar a consulta." /><button className="button outline" onClick={() => { const reset = { month: '', course: '', period: '', status: '', responsible: '' }; setDraft(reset); setFilters(reset); }}>Limpar filtros</button></section> : <div className="reports-grid">
      <section className="panel report-panel"><div className="panel-title-row"><div><h2>Atendimentos por semana</h2><p>Distribuição no mês selecionado</p></div><span className="metric-icon blue"><ChartNoAxesCombined size={19} /></span></div><div className="bars" role="img" aria-label="Quantidade de atendimentos por semana">{weekCounts.map((x) => <div className="bar-row" key={x.week}><span>Semana {x.week}</span><div className="bar-track"><i style={{ width: `${(x.count / maxWeek) * 100}%` }} /></div><strong>{x.count}</strong></div>)}</div><small className="chart-caption">Total: {filtered.length} atendimentos no período</small></section>
      <section className="panel report-referrals"><div className="panel-title-row"><div><h2>Encaminhamentos à Coordenação</h2><p>Filtros por curso e período; status e responsável consideram os atendimentos vinculados.</p></div></div><div className="report-referral-count"><span>Solicitações registradas</span><strong>{String(reportReferrals.length).padStart(2, '0')}</strong><small>{reportReferrals.filter((r) => r.status === 'Pendente').length} pendentes · dados fictícios</small></div><button className="button outline wide" onClick={() => onNavigate('referrals')}>Ver encaminhamentos</button></section>
    </div>}
    <section className="report-privacy"><strong>Visão consolidada</strong><p>Os indicadores apresentam dados agregados. Laudos, diagnósticos e registros individuais não fazem parte deste relatório.</p><small>Recortes pequenos podem exigir proteção adicional contra reidentificação; relatórios oficiais e métricas dependem de validação institucional.</small></section>
  </div>;
}

function Empty({ title, text }) { return <div className="empty-state"><span><CalendarDays size={20} /></span><strong>{title}</strong><p>{text}</p></div>; }

function Info({ label, value }) { return <div className="detail-info"><span>{label}</span><strong>{value}</strong></div>; }

export default App;
