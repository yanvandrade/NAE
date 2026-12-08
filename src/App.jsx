import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Modal from './components/Modal.jsx';
import AuthFlow from './components/AuthFlow.jsx';
import Informatives from './components/Informatives.jsx';
import Referrals, { ReferralDetail } from './components/Referrals.jsx';
import { AdminPage, AuditPage } from './components/Administration.jsx';
import StudentForm from './components/StudentForm.jsx';
import { Agenda, AppointmentDetail, AppointmentForm, Overview, StudentDetail, Students, appointmentStatuses, statusLabel } from './components/WorkspacePages.jsx';
import RestrictedRecords from './components/RestrictedRecords.jsx';
import AssistiveDock from './components/AssistiveDock.jsx';
import { HelpButton, HelpCenter } from './components/Help.jsx';
import { api } from './lib/api.js';
import { canAccessPage, hasPermission } from './lib/permissions.js';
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

const homeForUser = (user) => navItems.find((item) => canAccessPage(user, item.id))?.id || 'no-access';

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
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState('demo');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [compactNav, setCompactNav] = useState(() => window.matchMedia('(max-width: 790px)').matches);
  const mobileButtonRef = useRef(null);
  const sidebarRef = useRef(null);
  const profileButtonRef = useRef(null);
  const notificationsButtonRef = useRef(null);
  const wasMobileOpen = useRef(false);
  const can = (permission) => hasPermission(user, permission);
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
  const [toastKind, setToastKind] = useState('success');
  const notify = (message) => { setToastKind('success'); setToast(message); };
  const notifyError = (message) => { setToastKind('error'); setToast(message); };
  const [busy, setBusy] = useState(false);
  const [dataError, setDataError] = useState('');
  const refreshVersion = useRef(0);

  const clearSession = useCallback(() => {
    ++refreshVersion.current;
    setUser(null); setAuthView('login'); setDashboard(null); setStudents([]); setAppointments([]); setAllAppointments([]); setReferrals([]);
    setSelected(null); setDetailTrail([]); setModal(''); setMenu(''); setMobileOpen(false); setPage('overview'); setHelpOpen(false); setDataError('');
  }, []);
  const completeLogin = (account) => { setUser(account); setPage(homeForUser(account)); setAuthView(''); };
  const checkSession = useCallback(async (signal) => {
    const result = await api('/api/session', { signal });
    if (signal?.aborted) return;
    if (result.user) {
      setUser((current) => JSON.stringify(current) === JSON.stringify(result.user) ? current : result.user);
      setAuthView('');
    } else clearSession();
  }, [clearSession]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([checkSession(controller.signal), api('/api/auth/config', { signal: controller.signal }).then((config) => { if (!controller.signal.aborted) setAuthMode(config.mode); })]).catch((error) => { if (!controller.signal.aborted) setDataError(error.message); }).finally(() => { if (!controller.signal.aborted) setAuthReady(true); });
    const expired = () => clearSession();
    window.addEventListener('nae-session-expired', expired);
    return () => { controller.abort(); window.removeEventListener('nae-session-expired', expired); };
  }, [checkSession, clearSession]);
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => checkSession().catch(() => {}), 30000);
    const focus = () => checkSession().catch(() => {});
    window.addEventListener('focus', focus);
    return () => { clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [user, checkSession]);
  useEffect(() => {
    if (user && navItems.some((item) => item.id === page) && !canAccessPage(user, page)) { setPage(homeForUser(user)); setSelected(null); setDetailTrail([]); }
  }, [user, page]);
  const logout = async () => {
    try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); clearSession(); }
    catch (error) { notifyError(error.message); }
  };

  const refresh = useCallback(async (signal) => {
      if (!user) return;
      const version = ++refreshVersion.current;
      const requestedDate = dateRef.current;
      const [d, s, a, all, r] = await Promise.all([
        canAccessPage(user, 'overview') ? api('/api/dashboard', { signal }) : null,
        hasPermission(user, 'students:read') ? api('/api/students', { signal }) : [],
        hasPermission(user, 'appointments:read') ? api(`/api/appointments?date=${requestedDate}`, { signal }) : [],
        hasPermission(user, 'appointments:read') ? api('/api/appointments', { signal }) : [],
        hasPermission(user, 'referrals:read') ? api('/api/referrals', { signal }) : [],
      ]);
      if (signal?.aborted || version !== refreshVersion.current || requestedDate !== dateRef.current) return;
      const decorate = (items) => items.map((item) => ({ ...item, hasRestrictedRecords: s.some((student) => student.id === item.studentId && student.hasRestrictedRecords) }));
      setDashboard(d ? { ...d, appointments: decorate(d.appointments || []) } : null);
      setStudents(s); setAppointments(decorate(a)); setAllAppointments(decorate(all)); setReferrals(r);
      setDataError('');
  }, [user]);
  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal).catch((error) => { if (!controller.signal.aborted) setDataError(error.message); });
    return () => controller.abort();
  }, [date, refresh]);
  useEffect(() => { setMobileOpen(false); }, [page, authView]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 790px)');
    const change = () => { setCompactNav(media.matches); if (!media.matches) setMobileOpen(false); };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    document.body.classList.toggle('menu-open', compactNav && mobileOpen);
    if (compactNav && mobileOpen) sidebarRef.current?.querySelector('button')?.focus();
    else if (compactNav && wasMobileOpen.current) requestAnimationFrame(() => mobileButtonRef.current?.focus());
    wasMobileOpen.current = mobileOpen;
    return () => document.body.classList.remove('menu-open');
  }, [mobileOpen, compactNav]);
  useEffect(() => {
    const closeMenu = (event) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') {
        if (menu) { (menu === 'profile' ? profileButtonRef : notificationsButtonRef).current?.focus(); setMenu(''); }
        if (mobileOpen) { setMobileOpen(false); mobileButtonRef.current?.focus(); }
      }
      if (event.key === 'Tab' && compactNav && mobileOpen) {
        const buttons = [...(sidebarRef.current?.querySelectorAll('button:not(:disabled), a[href]') || [])].filter((button) => button.getClientRects().length);
        const first = buttons[0]; const last = buttons.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', closeMenu);
    return () => window.removeEventListener('keydown', closeMenu);
  }, [menu, mobileOpen, compactNav]);
  useEffect(() => {
    if (!menu) return;
    const frame = requestAnimationFrame(() => document.getElementById(menu === 'profile' ? 'account-options' : 'notification-options')?.querySelector('button')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [menu]);
  useEffect(() => {
    if (!toast || toastKind === 'error') return;
    const timer = setTimeout(() => setToast(''), 6000);
    return () => clearTimeout(timer);
  }, [toast, toastKind]);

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
    try { await action(); saved = true; setModal(''); await refresh(); notify(success); }
    catch (error) {
      if (saved) setDataError(error.message);
      notifyError(saved ? 'Registro salvo. Não foi possível atualizar a lista; tente recarregar os dados.' : error.message);
    }
    finally { setBusy(false); }
  };
  const saveStudent = (form) => withBusy(async () => {
    await api('/api/students', { method: 'POST', body: JSON.stringify(form) });
    setPage('students'); setSelected(null); setQuery(''); setCourseFilter('Todos os cursos');
  }, 'Estudante cadastrado. Cadastro salvo neste ambiente.');
  const updateStudent = (form) => withBusy(async () => {
    const updated = await api(`/api/students/${selected.id}`, { method: 'PATCH', body: JSON.stringify(form) });
    setSelected((current) => current?.id === updated.id && current.detailType === 'student' ? { ...current, ...updated } : current);
  }, 'Ficha do estudante atualizada.');
  const saveAppointment = (form) => withBusy(async () => {
    await api('/api/appointments', { method: 'POST', body: JSON.stringify(form) });
    setDate(form.date); setPage(formOrigin.page); setSelected(formOrigin.selected);
  }, 'Atendimento adicionado à agenda.');
  const saveReferral = (form) => withBusy(async () => {
    await api(referralDraft?.id ? `/api/referrals/${referralDraft.id}` : '/api/referrals', { method: referralDraft?.id ? 'PATCH' : 'POST', body: JSON.stringify(form) });
    setShowReferralForm(false);
  }, 'Encaminhamento registrado localmente. Nenhuma mensagem foi enviada.');
  const changeAppointmentStatus = (item, status) => withBusy(async () => {
    const updated = await api(`/api/appointments/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setSelected((current) => current?.id === item.id ? { ...current, ...updated } : current);
  }, 'Status do atendimento atualizado.');
  const saveAppointmentRecord = (item, form) => withBusy(async () => {
    const updated = await api(`/api/appointments/${item.id}`, { method: 'PATCH', body: JSON.stringify(form) });
    setSelected((current) => current?.id === item.id ? { ...current, ...updated } : current);
  }, 'Registro do acompanhamento salvo.');
  const createReferralFromAppointment = (item, values, done) => withBusy(async () => {
    const student = students.find((entry) => entry.id === item.studentId);
    await api('/api/referrals', { method: 'POST', body: JSON.stringify({ studentId: item.studentId, className: student?.className || '', subject: item.kind, destination: values.destination, context: values.context.trim() }) });
    done?.();
  }, 'Encaminhamento registrado no NAE. Nenhuma mensagem foi enviada.');
  const navigate = (id) => { if (!canAccessPage(user, id)) return; setPage(id); setSelected(null); setDetailTrail([]); setQuery(''); setStatusFilter('Todos os status'); setCourseFilter('Todos os cursos'); setShowReferralForm(false); setMenu(''); setMobileOpen(false); window.scrollTo({ top: 0 }); };
  const notifications = (() => {
    const items = [];
    const scheduled = (dashboard?.appointments || []).filter((item) => item.status === 'Agendado');
    scheduled.forEach((item) => items.push({ key: item.id, title: `${item.time} • ${item.student}`, text: `Atendimento agendado hoje • ${item.kind}`, action: () => openDetails(item, 'appointment') }));
    referrals.slice(0, 3).forEach((item) => items.push({ key: item.id, title: `${item.student} • registro do NAE`, text: item.subject, action: () => openDetails(item, 'referral') }));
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
  const routeKey = user ? `${page}:${selected?.detailType || ''}:${selected?.id || ''}:${showReferralForm}` : `access:${authView}`;
  useEffect(() => {
    document.title = `${user ? title : 'Acesso'} · NAE`;
    if (!authReady || !user) return;
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById('main-content');
      const heading = [...(main?.querySelectorAll('h1') || [])].find((element) => !element.closest('[hidden]') && element.getClientRects().length);
      if (heading) heading.setAttribute('tabindex', '-1');
      (heading || main)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [routeKey, authReady, Boolean(user), title]);
  const assistiveDock = <AssistiveDock routeKey={routeKey} currentPage={user ? page : 'login'} user={user} demo={user ? Boolean(user.demo) : authMode === 'demo'} onNavigate={(id) => { if (user && navItems.some((item) => item.id === id) && canAccessPage(user, id)) navigate(id); }} onOpenHelp={() => setHelpOpen(true)} />;

  if (!authReady) return <div className="session-loading" role="status">Verificando acesso…</div>;
  if (!user || authView) return <><AuthFlow view={authView || 'login'} setView={setAuthView} onComplete={completeLogin} />{assistiveDock}{helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}{dataError && <div className="toast" role="alert">{dataError}</div>}</>;

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={() => document.getElementById('main-content')?.focus()}>Pular para o conteúdo principal</a>
    <aside className="sidebar" id="primary-sidebar" ref={sidebarRef} inert={compactNav && !mobileOpen ? '' : undefined} aria-hidden={compactNav && !mobileOpen ? true : undefined} role={compactNav && mobileOpen ? 'dialog' : undefined} aria-modal={compactNav && mobileOpen ? true : undefined} aria-label={compactNav && mobileOpen ? 'Menu de navegação' : undefined}>
      {compactNav && <button className="sidebar-close button outline" onClick={() => { setMobileOpen(false); mobileButtonRef.current?.focus(); }}><X size={18} aria-hidden="true" />Fechar menu</button>}
      <button className="brand" onClick={() => navigate('overview')} aria-label="Ir para visão geral">
        <span className="brand-symbol"><UsersRound size={18} /></span>
        <span><strong>NAE</strong><small>Acolher. Orientar. Incluir.</small></span>
      </button>
      <div className="nav-caption">{['admin', 'audit'].includes(page) ? 'GESTÃO DE ACESSO' : 'ESPAÇO DE GESTÃO'}</div>
      <nav aria-label="Navegação principal">
        {navItems.filter((item) => canAccessPage(user, item.id)).map(({ id, label, icon: Icon }) => <button key={id} className={cx('nav-link', (page === id || (page === 'detail' && detailOrigin.page === id) || (page === 'new-appointment' && id === 'agenda') || (page === 'new-student' && id === 'students')) && 'active')} aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>
          <Icon size={17} strokeWidth={1.8} /><span>{id === 'informatives' && !can('informatives:write') ? 'Informativos' : label}</span>
        </button>)}
      </nav>
      <div className="sidebar-bottom"><button className="nav-link help-link" onClick={() => { setHelpOpen(true); setMobileOpen(false); }}><CircleHelp size={17} /><span>Ajuda e suporte</span></button>
        <div className="institution"><strong>UNINASSAU</strong><span>Aracaju · 2026.2</span></div></div>
    </aside>

    <main className="main-column" id="main-content" tabIndex="-1" inert={compactNav && mobileOpen ? '' : undefined}>
      <header className="topbar">
        <button ref={mobileButtonRef} className="mobile-menu icon-button" aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={mobileOpen} aria-controls="primary-sidebar" onClick={() => setMobileOpen((current) => !current)}><Menu size={19} /></button>
        <span className="topbar-org">Núcleo de Apoio ao Estudante</span>
        <div className="topbar-actions">
          <div className="topbar-popover-anchor"><button className={cx('icon-button notification', notifications.length && 'has-badge')} ref={notificationsButtonRef} aria-controls="notification-options" aria-label={`Notificações: ${notifications.length}`} aria-expanded={menu === 'notifications'} onClick={() => setMenu(menu === 'notifications' ? '' : 'notifications')}><Bell size={17} />{notifications.length > 0 && <span className="notification-badge">{notifications.length}</span>}</button>
            {menu === 'notifications' && <div className="topbar-popover" id="notification-options" role="region" aria-label="Notificações"><strong className="popover-title">Notificações</strong>{notifications.length ? <ul>{notifications.map((item) => <li key={item.key}><button onClick={() => { setMenu(''); item.action(); }}><strong>{item.title}</strong><small>{item.text}</small></button></li>)}</ul> : <p>Nenhuma pendência para hoje.</p>}<small className="popover-foot">Avisos internos • sem envio de e-mail ou WhatsApp.</small></div>}
          </div>
          <span className="avatar" aria-hidden="true">N</span>
          <div className="topbar-popover-anchor"><button ref={profileButtonRef} className="profile-button" aria-controls="account-options" aria-expanded={menu === 'profile'} onClick={() => setMenu(menu === 'profile' ? '' : 'profile')}><span><strong>{user.name}</strong><small>{user.profile}</small></span><ChevronDown size={15} /></button>
            {menu === 'profile' && <div className="topbar-popover profile-popover" id="account-options" role="region" aria-label="Opções da conta"><span className="popover-title">{user.name}<small>{user.email}</small></span><button onClick={() => { setMenu(''); setHelpOpen(true); }}>Ajuda e suporte</button><button className="danger" onClick={logout}>Sair da sessão</button></div>}
          </div>
        </div>
      </header>
      <div className="content">
        {page === 'no-access' && <section className="panel"><h1>Conta sem área autorizada</h1><p>Solicite ao administrador a revisão das permissões necessárias à sua função.</p><HelpButton topic="acesso">Ajuda sobre acesso</HelpButton></section>}
        {dataError && <div className="data-error" role="alert"><span>{dataError}</span><button className="button outline" onClick={() => refresh().catch((error) => setDataError(error.message))}>Tentar novamente</button></div>}
        {page === 'overview' && !dashboard && !dataError && <p role="status">Carregando registros…</p>}
        <div className="page-heading" hidden={['informatives', 'admin', 'audit', 'no-access'].includes(page) || (page === 'detail' && selected?.detailType === 'restricted')}>
          <div><h1>{page === 'overview' ? 'Visão geral' : title}</h1><p>{pageDescription(page, showReferralForm, selected)}</p></div>
          <div className="heading-actions">{(page === 'overview' || page === 'agenda') && can('appointments:write') && <button className="button primary" onClick={() => { startAppointment(); }}><Plus size={16} />Novo atendimento</button>}{page === 'students' && can('students:write') && <button className="button primary" onClick={() => startStudent()}><Plus size={16} />Cadastrar estudante</button>}{page === 'referrals' && can('referrals:write') && can('students:read') && (showReferralForm ? <button className="button outline" onClick={() => setShowReferralForm(false)}><ArrowLeft size={15} />Voltar aos encaminhamentos</button> : <button className="button primary" onClick={() => beginReferral()}><Plus size={16} />Registrar encaminhamento</button>)}{page === 'detail' && <>{selected?.detailType === 'student' && <>{can('students:write') && <button className="button outline" onClick={() => setModal('edit-student')}>Editar cadastro</button>}{can('appointments:write') && can('appointments:read') && <button className="button primary" onClick={() => { startAppointment(selected.id); }}><Plus size={16} />Novo atendimento</button>}</>}<button className="button outline" onClick={goBackFromDetail}><ArrowLeft size={15} />Voltar</button></>}</div>
        </div>
        {page === 'overview' && <Overview dashboard={dashboard} date={todayISO()} setPage={(nextPage) => { if (nextPage === 'agenda') setDate(todayISO()); setPage(nextPage); }} onDetails={openDetails} onReferral={openDetails} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} />}
        {page === 'agenda' && <Agenda date={date} setDate={setDate} appointments={visibleAppointments} dayAppointments={appointments} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} onDetails={openDetails} onStatus={changeAppointmentStatus} />}
        {page === 'students' && <Students canReadReferrals={can('referrals:read')} students={visibleStudents} allStudents={students} referrals={referrals} query={query} setQuery={setQuery} courses={courses} courseFilter={courseFilter} setCourseFilter={setCourseFilter} onDetails={(x) => openDetails(x, 'student')} />}
        {page === 'referrals' && <Referrals initialReferral={referralDraft} referrals={referrals} students={students} showForm={showReferralForm} onSave={saveReferral} busy={busy} onCancel={() => setShowReferralForm(false)} onDetails={(x) => openDetails(x, 'referral')} canEdit={can('referrals:write') && can('students:read')} />}
        {page === 'reports' && <Reports students={students} appointments={allAppointments} referrals={referrals} onNavigate={setPage} />}
        {page === 'informatives' && <Informatives students={students} profile={user.profile} canEdit={can('informatives:write')} />}
        {page === 'admin' && <AdminPage onNotify={notify} currentUser={user} onUserChanged={() => checkSession().catch((error) => notifyError(error.message))} />}
        {page === 'audit' && <AuditPage />}
        {page === 'detail' && selected?.detailType === 'student' && <StudentDetail key={selected.id} student={students.find((item) => item.id === selected.id) || selected} appointments={allAppointments.filter((a) => a.studentId === selected.id)} referrals={referrals.filter((r) => r.studentId === selected.id)} onAppointment={can('appointments:read') ? (a) => openDetails(a, 'appointment') : undefined} onReferral={can('referrals:read') ? (r) => openDetails(r, 'referral') : undefined} onRestricted={() => openDetails(selected, 'restricted')} onAgenda={canAccessPage(user, 'agenda') ? () => { setDate(todayISO()); navigate('agenda'); } : undefined} onSaveAppointment={saveAppointmentRecord} onCreateReferral={createReferralFromAppointment} busy={busy} canReadRestricted={can('records:read')} canReadAppointments={can('appointments:read')} canReadReferrals={can('referrals:read')} canWriteAppointments={can('appointments:write')} canWriteReferrals={can('referrals:write')} />}
        {page === 'detail' && selected?.detailType === 'restricted' && <section data-speech-private aria-label="Área de registros restritos"><RestrictedRecords key={selected.id} student={selected} notify={notify} permissions={user.permissions} onChanged={refresh} onBack={goBackFromDetail} onReferrals={() => { setPage('referrals'); setSelected(null); setDetailTrail([]); setShowReferralForm(false); }} /></section>}
        {page === 'detail' && selected?.detailType === 'appointment' && <AppointmentDetail key={selected.id} appointment={selected} referrals={referrals} onStatus={changeAppointmentStatus} onStudent={() => { const student = students.find((item) => item.id === selected.studentId); if (student) openDetails(student, 'student'); }} canWriteAppointments={can('appointments:write')} busy={busy} onBack={() => { setDate(selected.date); setPage('agenda'); setSelected(null); setDetailTrail([]); }} onRestricted={() => { const student = students.find((item) => item.id === selected.studentId); if (student) openDetails(student, 'restricted'); }} onCreateReferral={createReferralFromAppointment} onReferral={(item) => openDetails(item, 'referral')} />}
        {page === 'detail' && selected?.detailType === 'referral' && <ReferralDetail referral={selected} onStudent={can('students:read') ? () => { const student = students.find((s) => s.id === selected.studentId); if (student) openDetails(student, 'student'); } : undefined} canEdit={can('referrals:write')} busy={busy} onEdit={() => beginReferral(selected)} onBack={() => { setPage('referrals'); setSelected(null); setDetailTrail([]); }} />}
        {page === 'new-appointment' && <AppointmentForm students={students} date={date} initialStudentId={appointmentStudentId} onSave={saveAppointment} onCancel={cancelForm} busy={busy} />}
        {page === 'new-student' && <StudentForm layout="page" courses={courses.slice(1)} onSave={saveStudent} onCancel={cancelForm} busy={busy} />}
      </div>
    </main>
    {modal === 'edit-student' && selected?.detailType === 'student' && <Modal title="Editar cadastro do estudante" subtitle="Mantenha os dados acadêmicos da ficha completos e atualizados." onClose={() => setModal('')}><StudentForm student={selected} courses={courses.slice(1)} onSave={updateStudent} onCancel={() => setModal('')} busy={busy} /></Modal>}
    {helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}
    {menu && <div className="popover-scrim" onClick={() => setMenu('')} />}
    {toast && <div className="toast" role={toastKind === 'error' ? 'alert' : 'status'} aria-atomic="true"><CheckCircle2 size={17} />{toast}<button aria-label="Fechar aviso" onClick={() => setToast('')}><X size={16} /></button></div>}
    <div className="mobile-scrim" aria-hidden="true" onClick={() => { setMobileOpen(false); mobileButtonRef.current?.focus(); }} />
    {assistiveDock}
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
    overview: 'Agenda, estudantes e encaminhamentos do NAE.',
    agenda: 'Consulte horários e acompanhe os atendimentos da equipe.',
    students: 'Consulte estudantes acompanhados pelo NAE.',
    referrals: 'Consulte as solicitações registradas pelo NAE.',
    reports: 'Acompanhe atendimentos e encaminhamentos por período.',
    admin: 'Gerencie contas e privilégios autorizados.',
    audit: 'Consulte o histórico das ações registradas.',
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
      <label className="field">Período acadêmico<select value={draft.period} onChange={(e) => update('period', e.target.value)}><option value="">Todos os períodos</option>{periods.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Status do atendimento<select value={draft.status} onChange={(e) => update('status', e.target.value)}><option value="">Todos os status</option>{appointmentStatuses.map((x) => <option key={x} value={x}>{statusLabel(x)}</option>)}</select></label>
      <div className="report-filter-actions"><button className="button primary"><SlidersHorizontal size={15} />Aplicar filtros</button></div>
    </form>
    <div className="report-results">
    <div className="metric-grid report-metrics"><Metric title="Atendimentos registrados" value={filtered.length} caption="No período selecionado" icon={CalendarDays} tone="blue" /><Metric title="Estudantes acompanhados" value={studentIds.size} caption="Com atendimento no período" icon={UsersRound} tone="blue" /><Metric title="Encaminhamentos registrados" value={reportReferrals.length} caption="Solicitações do NAE no período" icon={FileText} tone="amber" /></div>
    {noResults ? <section className="panel report-empty"><Empty title="Nenhum dado no período" text="Ajuste o período, curso, turma ou status para refinar a consulta." /><button className="button outline" onClick={() => { const reset = { month: '', course: '', period: '', status: '', responsible: '' }; setDraft(reset); setFilters(reset); }}>Limpar filtros</button></section> : <div className="reports-grid">
      <section className="panel report-panel"><div className="panel-title-row"><div><h2>Atendimentos por semana</h2><p>Distribuição no mês selecionado</p></div><span className="metric-icon blue"><ChartNoAxesCombined size={19} /></span></div><div className="bars" role="img" aria-label="Quantidade de atendimentos por semana">{weekCounts.map((x) => <div className="bar-row" key={x.week}><span>Semana {x.week}</span><div className="bar-track"><i style={{ width: `${(x.count / maxWeek) * 100}%` }} /></div><strong>{x.count}</strong></div>)}</div><small className="chart-caption">Total: {filtered.length} atendimentos no período</small></section>
      <section className="panel report-referrals"><div className="panel-title-row"><h2>Encaminhamentos à Coordenação</h2></div><div className="report-referral-count"><span>Solicitações registradas</span><strong>{String(reportReferrals.length).padStart(2, '0')}</strong><small>Sem atualização da Coordenação</small></div><button className="button outline wide" onClick={() => onNavigate('referrals')}>Ver encaminhamentos</button></section>
    </div>}
    </div>
    <HelpButton topic="relatorios">Ajuda sobre relatórios</HelpButton>
  </div>;
}

function Empty({ title, text }) { return <div className="empty-state"><span><CalendarDays size={20} /></span><strong>{title}</strong><p>{text}</p></div>; }

function Info({ label, value }) { return <div className="detail-info"><span>{label}</span><strong>{value}</strong></div>; }

export default App;
