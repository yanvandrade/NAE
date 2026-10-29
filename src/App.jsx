import { useCallback, useEffect, useMemo, useState } from 'react';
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
  { id: 'reports', label: 'Relatórios', icon: ChartNoAxesCombined },
  { id: 'admin', label: 'Administração', icon: Settings },
  { id: 'audit', label: 'Auditoria', icon: ScrollText },
];
const todayISO = () => new Date().toISOString().slice(0, 10);
const formatDate = (value, options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => {
  if (!value) return '—';
  return new Intl.DateTimeFormat('pt-BR', options).format(new Date(`${value}T12:00:00`));
};
const dateShort = (value) => formatDate(value, { day: '2-digit', month: '2-digit', year: 'numeric' });
const cx = (...values) => values.filter(Boolean).join(' ');

async function api(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await response.json();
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
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos os status');
  const [courseFilter, setCourseFilter] = useState('Todos os cursos');
  const [showReferralForm, setShowReferralForm] = useState(false);
  const [modal, setModal] = useState('');
  const [appointmentStudentId, setAppointmentStudentId] = useState('');
  const [restrictedRecords, setRestrictedRecords] = useState({
    s1: [{ id: 'demo-record-1', title: 'Acolhimento inicial', type: 'Registro interno', documentDate: '2026-10-01', createdAt: '2026-10-01', relevant: 'Estudante relata dificuldade para acompanhar materiais em fonte pequena. Solicitou acolhimento para organização dos apoios acadêmicos.', internalNotes: 'Alinhar necessidades no próximo atendimento. Nenhum documento apresentado neste contato.', attachmentName: '' }],
  });
  const [selected, setSelected] = useState(null);
  const [detailOrigin, setDetailOrigin] = useState({ page: 'overview', selected: null });
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [d, s, a, all, r] = await Promise.all([
        api('/api/dashboard'), api('/api/students'), api(`/api/appointments?date=${date}`), api('/api/appointments'), api('/api/referrals'),
      ]);
      setDashboard(d); setStudents(s); setAppointments(a); setAllAppointments(all); setReferrals(r);
    } catch (error) { setToast(error.message); }
  }, [date]);
  useEffect(() => { refresh(); }, [refresh]);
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

  const withBusy = async (action, success, preserveSelection = false) => {
    setBusy(true);
    try { await action(); await refresh(); setModal(''); if (!preserveSelection) setSelected(null); setToast(success); }
    catch (error) { setToast(error.message); }
    finally { setBusy(false); }
  };
  const saveStudent = (form) => withBusy(async () => {
    await api('/api/students', { method: 'POST', body: JSON.stringify(form) });
  }, 'Estudante cadastrado. Dados demonstrativos salvos neste ambiente.');
  const saveAppointment = (form) => withBusy(async () => {
    await api('/api/appointments', { method: 'POST', body: JSON.stringify(form) });
  }, 'Atendimento adicionado à agenda demonstrativa.');
  const saveReferral = (form) => withBusy(async () => {
    await api('/api/referrals', { method: 'POST', body: JSON.stringify(form) });
    setShowReferralForm(false);
  }, 'Encaminhamento registrado localmente. Nenhuma mensagem foi enviada.');
  const changeAppointmentStatus = (item, status) => withBusy(async () => {
    const updated = await api(`/api/appointments/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setSelected((current) => current?.id === item.id ? { ...current, ...updated, kind: current.kind } : current);
  }, 'Status do atendimento atualizado.', true);
  const changeReferralStatus = (item, status) => withBusy(async () => {
    const updated = await api(`/api/referrals/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setSelected((current) => current?.id === item.id ? { ...current, ...updated, kind: current.kind } : current);
  }, 'Status demonstrativo atualizado. Nenhuma mensagem foi enviada.', true);

  const openDetails = (item, kind = 'appointment') => {
    setDetailOrigin({ page, selected: page === 'detail' ? selected : null });
    setSelected({ ...item, kind }); setModal(''); setPage('detail');
  };
  const goBackFromDetail = () => {
    if (detailOrigin.page === 'detail' && detailOrigin.selected) { setSelected(detailOrigin.selected); setPage('detail'); }
    else { setSelected(null); setPage(detailOrigin.page); }
  };
  const detailTitle = selected?.kind === 'student' ? 'Ficha do estudante' : selected?.kind === 'restricted' ? 'Documentos e informações restritas' : selected?.kind === 'referral' ? 'Detalhe do encaminhamento' : 'Detalhe do atendimento';
  const title = page === 'detail' ? detailTitle : page === 'referrals' && showReferralForm ? 'Registrar encaminhamento' : navItems.find((n) => n.id === page)?.label || 'Visão geral';

  if (authView) return <AuthFlow view={authView} setView={setAuthView} onComplete={(profile) => { setDemoProfile(profile); setAuthView(''); }} onExit={() => setAuthView('login')} />;

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Pular para o conteúdo principal</a>
    <aside className="sidebar">
      <button className="brand" onClick={() => setPage('overview')} aria-label="Ir para visão geral">
        <span className="brand-symbol"><UsersRound size={18} /></span>
        <span><strong>NAE</strong><small>Acolher · Incluir · Acompanhar</small></span>
      </button>
      <div className="nav-caption">ESPAÇO DE GESTÃO</div>
      <nav aria-label="Navegação principal">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={cx('nav-link', (page === id || (page === 'detail' && detailOrigin.page === id)) && 'active')} onClick={() => { setPage(id); setSelected(null); setQuery(''); }}>
          <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
        </button>)}
      </nav>
      <div className="sidebar-bottom"><button className="nav-link help-link" onClick={() => setToast('Este protótipo usa dados fictícios e não oferece suporte institucional real.')}><CircleHelp size={17} /><span>Ajuda e suporte</span></button>
        <div className="institution"><strong>UNINASSAU</strong><span>Aracaju · 2026.2</span></div></div>
    </aside>

    <main className="main-column" id="main-content" tabIndex="-1">
      <header className="topbar">
        <button className="mobile-menu icon-button" aria-label="Abrir menu" onClick={() => document.body.classList.toggle('menu-open')}><Menu size={19} /></button>
        <span className="topbar-org">Núcleo de Apoio ao Estudante</span>
        {page === 'audit' ? <div className="audit-session-label"><ShieldCheck size={15}/>Sessão demonstrativa · sem identidade integrada</div> : <div className="topbar-actions"><button className="icon-button notification" aria-label="Notificações demonstrativas" onClick={() => setToast('Você está em modo demonstração. Não há notificações reais.')}><Bell size={17} /></button><span className="avatar">N</span><button className="profile-button" onClick={() => setAuthView('profiles')}><span><strong>{demoProfile}</strong><small>Sessão demonstrativa</small></span><ChevronDown size={15} /></button></div>}
      </header>
      <div className="content">
        <div className="page-heading">
          <div><div className="eyebrow">NAE <span>·</span> {title}</div><h1>{page === 'overview' ? 'Visão geral' : title}</h1><p>{pageDescription(page, showReferralForm, selected)}</p></div>
          <div className="heading-actions">{page === 'overview' && <span className="demo-pill"><span />Demonstração</span>}{(page === 'overview' || page === 'agenda') && <button className="button primary" onClick={() => { setAppointmentStudentId(''); setModal('appointment'); }}><Plus size={16} />Novo atendimento</button>}{page === 'students' && <button className="button primary" onClick={() => setModal('student')}><Plus size={16} />Cadastrar estudante</button>}{page === 'referrals' && (showReferralForm ? <button className="button outline" onClick={() => setShowReferralForm(false)}><ArrowLeft size={15} />Voltar aos encaminhamentos</button> : <button className="button primary" onClick={() => setShowReferralForm(true)}><Plus size={16} />Registrar encaminhamento</button>)}{page === 'detail' && <>{selected?.kind === 'student' && <button className="button primary" onClick={() => { setAppointmentStudentId(selected.id); setModal('appointment'); }}><Plus size={16} />Novo atendimento</button>}<button className="button outline" onClick={goBackFromDetail}><ArrowLeft size={15} />Voltar</button></>}</div>
        </div>
        {page === 'overview' && <Overview dashboard={dashboard} date={date} setPage={setPage} onDetails={openDetails} onReferral={openDetails} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} />}
        {page === 'agenda' && <Agenda date={date} setDate={setDate} appointments={visibleAppointments} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} onDetails={openDetails} onStatus={changeAppointmentStatus} />}
        {page === 'students' && <Students students={visibleStudents} query={query} setQuery={setQuery} courses={courses} courseFilter={courseFilter} setCourseFilter={setCourseFilter} onDetails={(x) => openDetails(x, 'student')} />}
        {page === 'referrals' && <Referrals referrals={referrals} students={students} showForm={showReferralForm} onSave={saveReferral} busy={busy} onCancel={() => setShowReferralForm(false)} onDetails={(x) => openDetails(x, 'referral')} onStatus={changeReferralStatus} />}
        {page === 'reports' && <Reports students={students} appointments={allAppointments} referrals={referrals} onNavigate={setPage} />}
        {page === 'admin' && <AdminPage />}
        {page === 'audit' && <AuditPage appointments={allAppointments} referrals={referrals} onDetails={openDetails} />}
        {page === 'detail' && selected?.kind === 'student' && <StudentDetail student={selected} appointments={allAppointments.filter((a) => a.studentId === selected.id)} referrals={referrals.filter((r) => r.studentId === selected.id)} onAppointment={(a) => openDetails(a, 'appointment')} onReferral={(r) => openDetails(r, 'referral')} onRestricted={() => openDetails(selected, 'restricted')} />}
        {page === 'detail' && selected?.kind === 'restricted' && <RestrictedRecords student={selected} records={restrictedRecords[selected.id] || []} onSave={(record) => setRestrictedRecords((current) => ({ ...current, [selected.id]: record.id ? (current[selected.id] || []).map((item) => item.id === record.id ? record : item) : [{ ...record, id: `local-${Date.now()}`, createdAt: todayISO() }, ...(current[selected.id] || [])] }))} onReferrals={() => { setPage('referrals'); setShowReferralForm(false); }} />}
        {page === 'detail' && selected?.kind === 'appointment' && <AppointmentDetail appointment={selected} onStudent={() => { const student = students.find((s) => s.id === selected.studentId); if (student) openDetails(student, 'student'); }} onStatus={changeAppointmentStatus} onReferral={() => { setPage('referrals'); setShowReferralForm(true); }} />}
        {page === 'detail' && selected?.kind === 'referral' && <ReferralDetail referral={selected} onStudent={() => { const student = students.find((s) => s.id === selected.studentId); if (student) openDetails(student, 'student'); }} onStatus={changeReferralStatus} />}
        <footer className="privacy-footer"><ShieldCheck size={15} /><span>Protótipo acadêmico · registros fictícios · sem envio externo ou controle real de acesso.</span></footer>
      </div>
    </main>
    {modal === 'appointment' && <Modal title="Novo atendimento" subtitle="Organize um acolhimento presencial na agenda do NAE." onClose={() => setModal('')}><AppointmentForm students={students} date={date} initialStudentId={appointmentStudentId} onSave={saveAppointment} onCancel={() => setModal('')} busy={busy} /></Modal>}
    {modal === 'student' && <Modal title="Cadastrar estudante" subtitle="Use somente dados acadêmicos e de contato necessários." onClose={() => setModal('')}><StudentForm onSave={saveStudent} onCancel={() => setModal('')} busy={busy} /></Modal>}
    {toast && <div className="toast" role="status"><CheckCircle2 size={17} />{toast}<button aria-label="Fechar aviso" onClick={() => setToast('')}><X size={16} /></button></div>}
    <div className="mobile-scrim" onClick={() => document.body.classList.remove('menu-open')} />
  </div>;
}

function AuthFlow({ view, setView, onComplete, onExit }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [profile, setProfile] = useState('Atendimento NAE');
  const [authorized, setAuthorized] = useState(true);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const submitLogin = (event) => {
    event.preventDefault(); setSubmitted(true);
    if (validEmail && password.trim()) setView('profiles');
  };
  const submitRecovery = (event) => { event.preventDefault(); setRecoverySent(true); };
  const brand = <aside className="auth-brand"><div className="auth-brand-logo"><UsersRound size={18}/><strong>NAE</strong></div><small>Acolher. Orientar. Incluir.</small><div className="auth-brand-message"><h1>Núcleo de Apoio ao Estudante</h1><p>Um espaço de acolhimento, orientação e inclusão na vida acadêmica.</p><hr/><p>O cuidado também está na informação que compartilhamos.</p><small>Acesso responsável, conforme as autorizações de cada usuário.</small></div><div className="auth-institution"><strong>UNINASSAU</strong><span>Aracaju · 2026.2</span></div></aside>;
  if (view === 'profiles') return <div className="auth-shell auth-profile-shell"><header className="auth-topbar"><span className="auth-brand-logo"><UsersRound size={18}/><strong>NAE</strong><small>/ UNINASSAU</small></span><span>Núcleo de Apoio ao Estudante</span></header><main className="profile-select-content"><div className="auth-state-banner"><ShieldCheck size={16}/>Sessão demonstrativa · estado fictício</div><h1>Selecione seu perfil</h1><p className="auth-subtitle">Somente perfis já autorizados. A escolha não amplia o acesso.</p><div className="profile-choice-grid"><button className={`profile-choice ${profile === 'Atendimento NAE' ? 'chosen' : ''}`} onClick={() => { setAuthorized(true); setProfile('Atendimento NAE'); }}><span className="choice-icon"><UsersRound size={17}/></span><div><strong>Atendimento NAE</strong><small>Previamente autorizado · exemplo fictício</small><p>Acolhimento, acompanhamento e registro de demandas à Coordenação, no escopo autorizado.</p><b>{profile === 'Atendimento NAE' && authorized ? '✓ Selecionado' : '◯ Selecionar perfil'}</b></div></button><button className={`profile-choice ${profile === 'Gestão do NAE' ? 'chosen' : ''}`} onClick={() => { setAuthorized(true); setProfile('Gestão do NAE'); }}><span className="choice-icon"><LayoutDashboard size={17}/></span><div><strong>Gestão do NAE</strong><small>Previamente autorizado · exemplo fictício</small><p>Gestão e acompanhamento dos atendimentos, no escopo autorizado.</p><b>{profile === 'Gestão do NAE' && authorized ? '✓ Selecionado' : '◯ Selecionar perfil'}</b></div></button></div><div className="auth-state-banner"><ShieldCheck size={16}/><span><strong>A escolha não concede permissões.</strong><br/>Em uma implantação, o acesso exige autorização por usuário, recurso, ação e finalidade.</span></div><p className="auth-data-note">Cuidado com a informação<br/><span>Professores: somente orientações autorizadas da Coordenação, sem laudos, diagnósticos, CID ou histórico restrito.</span></p><section className={`unauthorized-example ${!authorized ? 'is-active' : ''}`}><h2>Estado alternativo · nenhum perfil autorizado</h2><p>Não há contexto autorizado para este usuário. Em um sistema real, solicite revisão à instituição; não seriam exibidos recursos ou conteúdo restrito.</p><button className="text-action" onClick={() => setAuthorized(false)}>Simular ausência de perfil autorizado</button></section><div className="auth-profile-actions"><button className="button primary" disabled={!authorized} onClick={() => onComplete(profile)}>Continuar com {profile}</button><button className="button outline" onClick={onExit}>Sair da sessão</button></div><AuthFoot/></main></div>;
  return <div className="auth-shell auth-login-shell">{brand}<main className="auth-main"><div className="auth-breadcrumb">NAE / Acesso{view === 'recovery' ? ' / Recuperação de senha' : view === 'error' ? ' / Erro e validação' : ''}</div><div className="auth-card-wrap">{view === 'recovery' ? <section className="auth-card recovery-card"><span className="auth-overline">PROPOSTA VISUAL · SUJEITA À POLÍTICA INSTITUCIONAL</span><h2>Recuperação de senha</h2><p>Acesso restrito para responsáveis e profissionais autorizados NAE. Use o e-mail institucional vinculado à sua autorização.</p><form onSubmit={submitRecovery}><label className="field">E-mail institucional<input type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setRecoverySent(false); }} placeholder="seu.email@instituicao.edu.br"/></label><button className="button primary wide">Solicitar orientações</button></form>{recoverySent && <div className="auth-success" role="status"><ShieldCheck size={16}/><span>Resposta prevista · exemplo<br/><small>Em uma implementação, contas autorizadas receberiam instruções conforme a política institucional. Nenhuma mensagem foi enviada.</small></span></div>}<small className="auth-card-note">Demonstração sem envio, criação de conta ou concessão de acesso.</small><button className="button outline wide" onClick={() => { setView('login'); setSubmitted(false); }}>Voltar ao login</button></section> : <section className="auth-card"><h2>Acesso restrito</h2><p>Exclusivo para profissionais autorizados do NAE.</p>{submitted && <div className="auth-alert" role="alert"><strong><ShieldCheck size={15}/>Alternativa A · falha ao entrar</strong><span>Não foi possível entrar. Confira e-mail e senha e tente novamente.</span></div>}<div className="auth-exclusive"><strong>Acesso exclusivo</strong><span>Acesso mediante autorização institucional. Sem acesso de estudante ou autocadastro.</span></div><form onSubmit={submitLogin} noValidate><label className={`field ${submitted && !validEmail ? 'field-invalid' : ''}`}>E-mail institucional *<input autoFocus type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu.email@instituicao.edu.br" aria-invalid={submitted && !validEmail}/>{submitted && !validEmail && <small className="field-error">Erro: informe um e-mail institucional válido.</small>}</label><label className={`field ${submitted && !password.trim() ? 'field-invalid' : ''}`}>Senha<div className="password-input"><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Digite sua senha" aria-invalid={submitted && !password.trim()}/><button type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword((current) => !current)}><Eye size={16}/>{showPassword ? 'Ocultar senha' : 'Mostrar senha'}</button></div>{submitted && !password.trim() && <small className="field-error">Erro: informe sua senha.</small>}</label><button className="button primary wide auth-submit">Entrar</button></form><button className="auth-link" onClick={() => { setView('recovery'); setRecoverySent(false); }}>Recuperação de senha</button><small className="auth-card-note">Ações demonstrativas, sem autenticação ou envio. Sem autocadastro; perfil não concede acesso.</small></section>}</div><AuthFoot/></main></div>;
}

function AuthFoot() { return <footer className="auth-foot"><strong>Demonstração visual · protótipo estático</strong><span>Protótipo estático · sem autenticação, envio de e-mail ou controle de acesso real.</span></footer>; }

function pageDescription(page, showReferralForm = false, selected = null) {
  if (page === 'referrals' && showReferralForm) return 'Encaminhamentos à Coordenação / Novo registro';
  if (page === 'detail' && selected?.kind === 'student') return `Estudantes / ${selected.name}`;
  if (page === 'detail' && selected?.kind === 'restricted') return `Estudantes / ${selected.name} / Registros restritos`;
  if (page === 'detail' && selected?.kind === 'appointment') return `Agenda / Atendimento de ${selected.student}`;
  if (page === 'detail' && selected?.kind === 'referral') return `Encaminhamento / ${selected.student} / ${selected.subject}`;
  return ({
    overview: 'Acompanhe os acolhimentos, as orientações pedagógicas e o apoio à inclusão.',
    agenda: 'Acompanhe os horários e atualize o andamento dos acolhimentos.',
    students: 'Encontre estudantes e consulte os dados acadêmicos de acompanhamento.',
    referrals: 'Acompanhe os encaminhamentos demonstrativos para as coordenações.',
    reports: 'Acompanhe atendimentos e encaminhamentos por período.',
    admin: 'Consulte os perfis e a proposta de permissões do sistema.',
    audit: 'Consulte eventos ilustrativos de ações administrativas, sem conteúdo sensível.',
  })[page];
}

function Overview({ dashboard, date, setPage, onDetails, onReferral, query, setQuery, statusFilter, setStatusFilter }) {
  const allToday = dashboard?.appointments || [];
  const today = allToday.filter((a) => (statusFilter === 'Todos os status' || a.status === statusFilter) && (!query || `${a.student} ${a.enrollment} ${a.course}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))));
  const refs = dashboard?.referrals || [];
  return <>
    <section className="purpose-banner" aria-label="Atuação do NAE">
      <span className="purpose-icon"><Accessibility size={23} /></span>
      <div><span className="purpose-kicker">INCLUSÃO E APOIO À APRENDIZAGEM</span><p>O NAE acolhe estudantes com deficiência e outras necessidades acadêmicas, orientando adaptações e acompanhamento pedagógico.</p></div>
      <span className="purpose-chip">Acessibilidade <span>·</span> Orientação <span>·</span> Acolhimento</span>
    </section>
    <div className="metric-grid">
      <Metric title="Atendimentos hoje" value={String(dashboard?.today ?? '—').padStart(2, '0')} caption="Na agenda selecionada" icon={CalendarDays} tone="blue" />
      <Metric title="Estudantes acompanhados" value={dashboard?.accompanied ?? '—'} caption="Neste ambiente demonstrativo" icon={UsersRound} tone="blue" />
      <Metric title="Encaminhamentos pendentes" value={String(dashboard?.pending ?? '—').padStart(2, '0')} caption="Sem envio externo real" icon={FileText} tone="amber" />
    </div>
    <div className="overview-grid">
      <section className="panel agenda-panel">
        <div className="panel-title-row"><div><h2>Agenda de hoje</h2><p>{formatDate(date)}</p></div><button className="button outline" onClick={() => setPage('agenda')}>Ver agenda</button></div>
        <div className="table-tools"><label className="searchbox"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome ou matrícula" aria-label="Buscar atendimentos" /></label><select className="select-button" aria-label="Filtrar por status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option>Todos os status</option>{['Agendado', 'Em acolhimento', 'Em acompanhamento', 'Enc. registrado', 'Concluído', 'Remarcado'].map((x) => <option key={x}>{x}</option>)}</select></div>
        <AppointmentTable appointments={today.slice(0, 5)} onDetails={onDetails} compact />
        <div className="table-foot">Exibindo {Math.min(today.length, 5)} de {allToday.length} atendimentos desta agenda</div>
      </section>
      <section className="panel referral-panel">
        <div className="panel-title-row"><div><h2>Encaminhamentos à Coordenação</h2><p>Consulte o status e o histórico demonstrativo.</p></div></div>
        {refs.length ? <><div className="notice amber-notice"><Clock3 size={17} /><div><strong>{String(refs.filter((x) => x.status === 'Pendente').length).padStart(2, '0')} pendentes</strong><small>Registro demonstrativo, sem envio real.</small></div></div><div className="referral-mini-list">{refs.slice(0, 2).map((item) => <button key={item.id} className="mini-referral" onClick={() => onReferral(item, 'referral')}><strong>{item.student}</strong><small>{item.course} · {item.subject}</small><span><FileText size={13} />Ver status e histórico</span></button>)}</div></> : <Empty title="Sem encaminhamentos" text="Os novos encaminhamentos aparecerão aqui." />}
        <button className="button outline wide" onClick={() => setPage('referrals')}>Ver encaminhamentos</button>
      </section>
    </div>
    <div className="info-banner"><ShieldCheck size={19} /><div><strong>O cuidado também está na informação que compartilhamos.</strong><span>Professores devem receber somente orientações pedagógicas práticas, sem laudos, CID ou diagnóstico.</span></div></div>
  </>;
}

function Metric({ title, value, caption, icon: Icon, tone }) {
  return <div className="metric-card"><div><span>{title}</span><strong>{value}</strong><small>{caption}</small></div><span className={cx('metric-icon', tone)}><Icon size={17} /></span></div>;
}

function AppointmentTable({ appointments, onDetails, compact = false, onStatus }) {
  if (!appointments.length) return <Empty title="Nenhum atendimento nesta data" text="Escolha outra data ou registre um novo atendimento." />;
  return <div className="table-wrap"><table><thead><tr><th>Horário</th><th>Estudante</th>{!compact && <th>Motivo educacional</th>}{!compact && <th>Responsável</th>}<th>Status</th><th>Ação</th></tr></thead><tbody>{appointments.map((a) => <tr key={a.id}><td className="time-cell">{a.time}</td><td><strong className="person-name">{a.student}</strong><small className="person-sub">{a.course} • {a.period}</small></td>{!compact && <td>{a.kind}</td>}{!compact && <td>{a.responsible}</td>}<td><Status value={a.status} /></td><td><button className="text-action" onClick={() => onDetails(a)}>Ver atendimento <ArrowRight size={14} /></button>{onStatus && a.status === 'Agendado' && <button title="Iniciar acolhimento" className="row-icon-action" onClick={() => onStatus(a, 'Em acolhimento')}><ArrowRight size={14} /></button>}</td></tr>)}</tbody></table></div>;
}

function Agenda({ date, setDate, appointments, query, setQuery, statusFilter, setStatusFilter, onDetails, onStatus }) {
  const moveDate = (days) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + days); setDate(d.toISOString().slice(0, 10)); };
  return <section className="panel page-panel">
    <div className="agenda-controls"><div className="date-nav"><button className="icon-button bordered" onClick={() => moveDate(-1)} aria-label="Dia anterior"><ChevronLeft size={17} /></button><button className="button outline today-button" onClick={() => setDate(todayISO())}>Hoje</button><button className="icon-button bordered" onClick={() => moveDate(1)} aria-label="Próximo dia"><ChevronRight size={17} /></button><strong>{formatDate(date)}</strong></div><div className="control-fields"><label>Data<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><label>Buscar<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome ou matrícula" /></label><label>Status<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option>Todos os status</option>{['Agendado', 'Em acolhimento', 'Em acompanhamento', 'Enc. registrado', 'Concluído', 'Remarcado'].map((x) => <option key={x}>{x}</option>)}</select></label></div></div>
    <div className="panel-title-row table-heading"><div><h2>Atendimentos do dia</h2><p>{appointments.length} registro{appointments.length === 1 ? '' : 's'} · atualizações salvas neste protótipo</p></div><span className="quiet-label"><SlidersHorizontal size={14} /> Filtros aplicados na lista</span></div>
    <AppointmentTable appointments={appointments} onDetails={onDetails} onStatus={onStatus} />
    <div className="info-banner subtle"><ShieldCheck size={18} /><div><strong>Ausência sem punição acadêmica.</strong><span>O não comparecimento ao atendimento do NAE não altera frequência ou situação acadêmica.</span></div></div>
  </section>;
}

function Students({ students, query, setQuery, courses, courseFilter, setCourseFilter, onDetails }) {
  return <section className="panel page-panel">
    <div className="student-stats"><Metric title="Estudantes acompanhados" value={students.length} caption="Registros demonstrativos" icon={UsersRound} tone="blue" /><Metric title="Em acompanhamento" value={students.filter((s) => s.status === 'Em acompanhamento').length} caption="Situação atual" icon={Activity} tone="blue" /><Metric title="Novos cadastros" value={students.filter((s) => s.status === 'Novo cadastro').length} caption="Neste ambiente" icon={Plus} tone="violet" /></div>
    <div className="panel-title-row table-heading"><div><h2>Estudantes</h2><p>Consulte dados acadêmicos e situação de acompanhamento.</p></div></div>
    <div className="filter-row"><label className="searchbox"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome ou matrícula" /></label><select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>{courses.map((x) => <option key={x}>{x}</option>)}</select></div>
    {students.length ? <div className="table-wrap"><table><thead><tr><th>Estudante</th><th>Curso / período</th><th>Situação</th><th>Cadastro</th><th>Ação</th></tr></thead><tbody>{students.map((s) => <tr key={s.id}><td><strong className="person-name">{s.name}</strong><small className="person-sub">Matrícula {s.enrollment}</small></td><td>{s.course}<small className="person-sub">{s.period}</small></td><td><Status value={s.status} /></td><td>{dateShort(s.createdAt)}</td><td><button className="text-action" onClick={() => onDetails(s)}>Abrir ficha <ArrowRight size={14} /></button></td></tr>)}</tbody></table></div> : <Empty title="Nenhum estudante encontrado" text="Ajuste os filtros ou cadastre um estudante." />}
    <div className="privacy-note"><ShieldCheck size={16} /><span>Esta lista não contém laudos, CID ou diagnósticos. Dados de demonstração não devem ser substituídos por informações reais.</span></div>
  </section>;
}

function Referrals({ referrals, students, showForm, onSave, busy, onCancel, onDetails, onStatus }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Todos os status');
  const pending = referrals.filter((r) => r.status === 'Pendente').length;
  const registered = referrals.filter((r) => r.status !== 'Pendente').length;
  const filtered = referrals.filter((r) => (status === 'Todos os status' || r.status === status) && (!search || `${r.student} ${r.course} ${r.className || ''} ${r.subject}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))));
  if (showForm) return <ReferralForm students={students} onSave={onSave} onCancel={onCancel} busy={busy} />;
  return <div className="referral-page">
    <div className="metric-grid referral-metrics"><Metric title="Pendentes" value={String(pending).padStart(2, '0')} caption="Aguardando análise" icon={Clock3} tone="amber" /><Metric title="Solicitações registradas" value={String(referrals.length).padStart(2, '0')} caption="Total neste exemplo" icon={FileText} tone="blue" /><Metric title="Concluídos / visualizados" value={String(registered).padStart(2, '0')} caption="Status locais" icon={CheckCircle2} tone="blue" /></div>
    <div className="panel page-panel"><div className="referral-intro"><div className="notice amber-notice"><Clock3 size={18} /><div><strong>Demonstração · registro NAE</strong><small>Os status são salvos localmente. Nenhum encaminhamento é enviado à Coordenação.</small></div></div><p>Registre apenas o contexto acadêmico e o apoio necessário. As informações destinadas a professores devem conter somente orientações pedagógicas autorizadas.</p></div>
      <div className="panel-title-row table-heading"><div><h2>Solicitações registradas</h2><p>{referrals.length} registros demonstrativos</p></div></div>
      <div className="filter-row referral-filters"><label className="field search-field">Buscar<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Estudante, turma ou motivo" /></label><label className="field">Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option>Todos os status</option><option>Pendente</option><option>Visualizado</option><option>Concluído</option></select></label></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Estudante / turma</th><th>Motivo / apoio</th><th>Destino</th><th>Status</th><th>Ação</th></tr></thead><tbody>{filtered.map((r) => <tr key={r.id}><td><strong className="person-name">{r.student}</strong><small className="person-sub">{r.className || r.course}</small></td><td>{r.subject}</td><td>{r.destination}</td><td><Status value={r.status} /></td><td><button className="text-action" onClick={() => onDetails(r, 'referral')}>Ver histórico <ArrowRight size={14} /></button>{r.status === 'Pendente' && <button className="row-icon-action" title="Marcar como visualizado (demonstração)" onClick={() => onStatus(r, 'Visualizado')}><Eye size={14} /></button>}</td></tr>)}</tbody></table></div> : <Empty title="Nenhuma solicitação encontrada" text="Ajuste os filtros ou registre um encaminhamento." />}
      <div className="privacy-note"><ShieldCheck size={16} /><span>Não inclua laudos, diagnósticos, CID ou histórico sensível nos campos destinados à Coordenação.</span></div>
    </div>
  </div>;
}

function ReferralForm({ students, onSave, onCancel, busy }) {
  const [form, setForm] = useState({ studentId: '', className: '', subject: '', destination: 'Coordenação do curso', context: '', support: '', note: '' });
  const selected = students.find((s) => s.id === form.studentId);
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  return <section className="panel referral-form-panel"><div className="referral-form-grid">
    <form className="referral-fields" onSubmit={(e) => { e.preventDefault(); onSave(form); }}><h2>Dados do encaminhamento</h2>
      <div className="referral-field-grid"><label className="field">Estudante <span>*</span><select required value={form.studentId} onChange={(e) => update('studentId', e.target.value)}><option value="">Selecione estudante</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.enrollment}</option>)}</select></label>
        <label className="field">Turma (opcional)<input value={form.className} onChange={(e) => update('className', e.target.value)} placeholder="Ex.: Turma 1A" /></label>
        <label className="field">Motivo <span>*</span><select required value={form.subject} onChange={(e) => update('subject', e.target.value)}><option value="">Selecione o motivo</option>{['Apoio para organização dos estudos','Adaptação acadêmica','Apoio para reforço acadêmico','Apoio para acessibilidade','Acompanhamento acadêmico','Outro motivo educacional'].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="field">Setor destinatário <span>*</span><select required value={form.destination} onChange={(e) => update('destination', e.target.value)}><option>Coordenação do curso</option><option>Coordenação acadêmica</option></select></label>
        <label className="field full">Contexto educacional relevante <span>*</span><input required maxLength="220" value={form.context} onChange={(e) => update('context', e.target.value)} placeholder="Descreva a necessidade acadêmica e o contexto da solicitação." /></label>
        <label className="field full">Apoio solicitado à Coordenação (opcional)<textarea maxLength="600" rows="3" value={form.support} onChange={(e) => update('support', e.target.value)} placeholder="Ex.: articulação de atividade acadêmica ou alinhamento de avaliação." /></label>
        <label className="field full">Observações complementares (opcional)<textarea maxLength="500" rows="3" value={form.note} onChange={(e) => update('note', e.target.value)} placeholder="Inclua somente dados necessários e autorizados, sem dados clínicos." /></label>
      </div>
      <div className="before-save"><strong>Antes de registrar</strong><p>O encaminhamento ficará com status “Pendente” nesta demonstração. Não haverá envio, integração ou resposta da Coordenação.</p></div>
      <div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy || !students.length}><FileText size={15} />{busy ? 'Registrando…' : 'Registrar encaminhamento'}</button></div>
    </form>
    <aside className="referral-summary"><h3>Resumo da solicitação</h3><span className="summary-demo">DEMONSTRAÇÃO · registro NAE</span><dl><dt>Estudante</dt><dd>{selected?.name || 'Selecione um estudante'}</dd><dt>Turma</dt><dd>{form.className || 'Não informada'}</dd><dt>Motivo / apoio</dt><dd>{form.subject || 'Aguardando seleção'}</dd><dt>Contexto</dt><dd>{form.context || 'Preencha o contexto educacional.'}</dd><dt>Solicitação de apoio</dt><dd>{form.support || 'Nenhuma orientação adicional informada.'}</dd><dt>Destinatário</dt><dd>{form.destination}</dd><dt>Status inicial</dt><dd><Status value="Pendente" /></dd></dl><div className="info-box blue-box"><strong>Privacidade e responsabilidades</strong><p>CID, diagnóstico e laudo não são solicitados. O NAE registra; a Coordenação analisa. No protótipo, o encaminhamento não é enviado e não há resposta real.</p></div></aside>
  </div></section>;
}

function Reports({ students, appointments, referrals, onNavigate }) {
  const monthNow = todayISO().slice(0, 7);
  const [draft, setDraft] = useState({ month: monthNow, course: '', period: '', status: '', responsible: '' });
  const [filters, setFilters] = useState({ month: monthNow, course: '', period: '', status: '', responsible: '' });
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const filtered = appointments.filter((a) => (!filters.month || a.date?.startsWith(filters.month)) && (!filters.course || a.course === filters.course) && (!filters.period || a.period === filters.period) && (!filters.status || a.status === filters.status) && (!filters.responsible || a.responsible === filters.responsible));
  const studentIds = new Set(filtered.map((a) => a.studentId));
  const reportReferrals = referrals.filter((r) => (!filters.month || r.createdAt?.startsWith(filters.month)) && (!filters.course || r.course === filters.course));
  const weekCounts = [1, 2, 3, 4].map((week) => ({ week, count: filtered.filter((a) => Math.min(4, Math.ceil(Number(a.date?.slice(8, 10)) / 7)) === week).length }));
  const maxWeek = Math.max(1, ...weekCounts.map((x) => x.count));
  const noResults = filtered.length === 0 && reportReferrals.length === 0;
  const courses = [...new Set(students.map((s) => s.course))].sort();
  const periods = [...new Set(students.map((s) => s.period).filter(Boolean))].sort();
  const responsibles = [...new Set(appointments.map((a) => a.responsible).filter(Boolean))].sort();
  return <div className="report-page">
    <section className="report-data-note"><ShieldCheck size={18} /><div><strong>DADOS FICTÍCIOS</strong><span>Os números são calculados sobre registros de demonstração. Não representam indicadores institucionais.</span></div></section>
    <form className="panel report-filters" onSubmit={(e) => { e.preventDefault(); setFilters(draft); }}>
      <label className="field">Período<input type="month" value={draft.month} onChange={(e) => update('month', e.target.value)} /></label>
      <label className="field">Curso<select value={draft.course} onChange={(e) => update('course', e.target.value)}><option value="">Todos os cursos</option>{courses.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Responsável<select value={draft.responsible} onChange={(e) => update('responsible', e.target.value)}><option value="">Toda a equipe</option>{responsibles.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Turma / período<select value={draft.period} onChange={(e) => update('period', e.target.value)}><option value="">Todas as turmas</option>{periods.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Status<select value={draft.status} onChange={(e) => update('status', e.target.value)}><option value="">Todos os status</option>{['Agendado', 'Em acolhimento', 'Em acompanhamento', 'Enc. registrado', 'Concluído', 'Remarcado'].map((x) => <option key={x}>{x}</option>)}</select></label>
      <div className="report-filter-actions"><span>Filtros aplicados localmente aos dados demonstrativos.</span><button className="button primary"><SlidersHorizontal size={15} />Aplicar filtros</button></div>
    </form>
    <div className="metric-grid report-metrics"><Metric title="Atendimentos registrados" value={filtered.length} caption="No período selecionado" icon={CalendarDays} tone="blue" /><Metric title="Estudantes acompanhados" value={studentIds.size} caption="Com atendimento no período" icon={UsersRound} tone="blue" /><Metric title="Encaminhamentos registrados" value={reportReferrals.length} caption={`${reportReferrals.filter((r) => r.status === 'Pendente').length} pendentes · dados fictícios`} icon={FileText} tone="amber" /></div>
    {noResults ? <section className="panel report-empty"><Empty title="Nenhum dado no período" text="Ajuste o período, curso, turma ou status para refinar a consulta." /><button className="button outline" onClick={() => { const reset = { month: '', course: '', period: '', status: '', responsible: '' }; setDraft(reset); setFilters(reset); }}>Limpar filtros</button></section> : <div className="reports-grid">
      <section className="panel report-panel"><div className="panel-title-row"><div><h2>Atendimentos por semana</h2><p>Distribuição no mês selecionado</p></div><span className="metric-icon blue"><ChartNoAxesCombined size={19} /></span></div><div className="bars" role="img" aria-label="Quantidade de atendimentos por semana">{weekCounts.map((x) => <div className="bar-row" key={x.week}><span>Semana {x.week}</span><div className="bar-track"><i style={{ width: `${(x.count / maxWeek) * 100}%` }} /></div><strong>{x.count}</strong></div>)}</div><small className="chart-caption">Total: {filtered.length} atendimentos no período</small></section>
      <section className="panel report-referrals"><div className="panel-title-row"><div><h2>Encaminhamentos à Coordenação</h2><p>Registros vinculados aos filtros atuais</p></div></div><div className="report-referral-count"><span>Solicitações registradas</span><strong>{String(reportReferrals.length).padStart(2, '0')}</strong><small>{reportReferrals.filter((r) => r.status === 'Pendente').length} pendentes · dados fictícios</small></div><button className="button outline wide" onClick={() => onNavigate('referrals')}>Ver encaminhamentos</button></section>
    </div>}
    <section className="report-privacy"><strong>Visão consolidada</strong><p>Os indicadores apresentam dados agregados. Laudos, diagnósticos e registros individuais não fazem parte deste relatório.</p><small>Recortes pequenos podem exigir proteção adicional contra reidentificação; relatórios oficiais e métricas dependem de validação institucional.</small></section>
  </div>;
}

function StudentDetail({ student, appointments, referrals, onAppointment, onReferral, onRestricted }) {
  const history = [...appointments].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  return <div className="detail-columns student-detail-columns">
    <section className="panel profile-card"><div className="profile-avatar"><UserRound size={24} /></div><h2>{student.name}</h2><Status value={student.status || 'Em acompanhamento'} /><p className="profile-course">{student.course}{student.period ? ` · ${student.period}` : ''}</p><Info label="Matrícula" value={student.enrollment} /><div className="detail-divider"/><Info label="Contato" value={<>{student.email || 'E-mail não informado'}<br/>{student.phone || 'Telefone não informado'}</>} /><Info label="Responsável pelo acompanhamento" value="Equipe NAE" /><p className="detail-caption">Cadastro acadêmico demonstrativo. Consulte apenas informações necessárias ao acompanhamento.</p></section>
    <div className="detail-stack">
      <section className="panel"><div className="panel-title-row"><div><h2>Histórico de atendimentos</h2><p>Registros associados ao estudante</p></div><span className="count-chip">{history.length}</span></div>{history.length ? <div className="table-wrap"><table><thead><tr><th>Data</th><th>Atendimento</th><th>Situação</th><th>Ação</th></tr></thead><tbody>{history.map((a) => <tr key={a.id}><td>{dateShort(a.date)}</td><td>{a.kind}<small className="person-sub">{a.time} · {a.location}</small></td><td><Status value={a.status}/></td><td><button className="text-action" onClick={() => onAppointment(a)}>Ver atendimento <ArrowRight size={14}/></button></td></tr>)}</tbody></table></div> : <Empty title="Sem atendimentos" text="Os atendimentos registrados aparecerão aqui."/>}</section>
      <section className="panel"><div className="panel-title-row"><div><h2>Encaminhamento à Coordenação</h2><p>Solicitações vinculadas a este estudante</p></div></div>{referrals.length ? <div className="linked-list">{referrals.map((r) => <article className="linked-item" key={r.id}><div><strong>{r.subject || 'Apoio acadêmico'}</strong><span>{r.destination || 'Coordenação'} · {dateShort(r.createdAt)}</span></div><Status value={r.status}/><button className="button outline" onClick={() => onReferral(r)}>Ver encaminhamento</button></article>)}</div> : <p className="muted-copy">Nenhum encaminhamento registrado para este cadastro.</p>}</section>
      <section className="panel restricted-panel"><div className="restricted-icon"><ShieldCheck size={19}/></div><div><h2>Documentos e informações restritas</h2><p>Notas de acompanhamento e documentos externos exigem autorização individual e controles de acesso institucionais.</p><span>Esta demonstração não oferece confidencialidade técnica nem armazena arquivos.</span><button className="button outline" onClick={onRestricted}>Abrir registros restritos</button></div></section>
    </div>
  </div>;
}

function RestrictedRecords({ student, records, onSave, onReferrals }) {
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState(records[0]?.id || '');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const active = records.find((record) => record.id === activeId) || records[0];
  const shown = records.filter((record) => `${record.title} ${record.type}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  const beginForm = (record = null) => {
    setForm(record ? { ...record } : { title: '', type: '', documentDate: '', relevant: '', internalNotes: '', attachmentName: '' });
    setEditing(true);
  };
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (event) => {
    event.preventDefault();
    const saved = form.id ? form : { ...form, createdAt: todayISO() };
    onSave(saved);
    if (!form.id) setActiveId(''); else setActiveId(form.id);
    setEditing(false);
  };
  return <div className="restricted-page">
    <section className="restricted-banner"><ShieldCheck size={18}/><div><strong>Registros de acesso restrito · autorização individual necessária</strong><span>Somente dados fictícios nesta demonstração. Não insira informações reais: não há autenticação, controle técnico de acesso ou armazenamento confidencial.</span></div>{!editing && <button className="button primary" onClick={() => beginForm()}><Plus size={15}/>Registro manual</button>}</section>
    {editing ? <div className="restricted-form-grid"><form className="panel restricted-form" onSubmit={submit}><div className="panel-title-row"><div><h2>Registro restrito de acompanhamento</h2><p>Estudantes / Documentos e informações restritas / Novo registro</p></div></div><div className="restricted-student-callout"><strong>{student.name}</strong><span>Identificação manual · matrícula {student.enrollment} · {student.course}{student.period ? ` · ${student.period}` : ''}</span><small>Nome identifica o estudante neste registro; vínculo automático e consulta institucional não estão disponíveis.</small></div><div className="restricted-form-fields"><label className="field full">Nome do registro <span>*</span><input required maxLength="120" value={form.title} onChange={(e) => update('title', e.target.value)} placeholder="Ex.: Acolhimento inicial"/></label><label className="field">Tipo de documento<input maxLength="80" value={form.type} onChange={(e) => update('type', e.target.value)} placeholder="Opcional"/></label><label className="field">Data do documento<input type="date" value={form.documentDate} onChange={(e) => update('documentDate', e.target.value)}/></label><label className="field full">Informações relevantes<textarea rows="4" maxLength="1500" value={form.relevant} onChange={(e) => update('relevant', e.target.value)} placeholder="Registre somente informações necessárias ao acompanhamento acadêmico. Não inclua diagnóstico, CID ou laudos neste protótipo."/></label><label className="field full">Observações internas<textarea rows="3" maxLength="1000" value={form.internalNotes} onChange={(e) => update('internalNotes', e.target.value)} placeholder="Observações necessárias para continuidade do atendimento."/></label></div><div className="attachment-demo"><FileText size={17}/><div><strong>Anexo estritamente opcional</strong><span>Anexos não estão disponíveis nesta demonstração. Não selecione documentos reais.</span><button type="button" className="button outline" disabled>Anexos indisponíveis</button></div></div><div className="form-actions"><span className="form-disclaimer">* Apenas o nome é obrigatório. Registro local nesta sessão.</span><button type="button" className="button outline" onClick={() => setEditing(false)}>Cancelar</button><button className="button primary"><Check size={15}/>{form.id ? 'Salvar alterações' : 'Salvar registro restrito'}</button></div></form><aside className="restricted-side"><div className="panel"><h2><ShieldCheck size={16}/> Registro confidencial</h2><p>Área restrita do NAE</p><small>Não compartilhe este conteúdo com professores nem o copie para encaminhamentos.</small><div className="info-box blue-box"><strong>Acesso por autorização explícita</strong><p>Acesso somente por autorização individual e escopo mínimo. Não existe vínculo real com autenticação institucional neste protótipo.</p></div></div><div className="panel"><h2>Encaminhamento separado</h2><p>O encaminhamento à Coordenação deve conter apenas estudante, turma, motivo e contexto educacional necessários.</p><p><strong>Salvar aqui não compartilha nem encaminha este registro.</strong></p><small>Professores recebem somente orientações práticas autorizadas; nunca diagnóstico ou documentos.</small><button className="button outline wide" onClick={onReferrals}>Ver encaminhamentos</button></div></aside></div>
    : <div className="restricted-content-grid"><div className="restricted-main-column"><section className="panel restricted-list-panel"><div className="panel-title-row"><div><h2>Registros de {student.name}</h2><p>{student.course} · Matrícula {student.enrollment}</p></div><span className="count-chip">{records.length} {records.length === 1 ? 'registro' : 'registros'}</span></div><label className="field">Buscar registro<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por título ou tipo de documento"/></label>{shown.length ? <div className="table-wrap"><table><thead><tr><th>Registro / tipo</th><th>Data do doc.</th><th>Anexo</th><th>Ação</th></tr></thead><tbody>{shown.map((record) => <tr key={record.id} className={active?.id === record.id ? 'selected-record' : ''}><td><strong>{record.title}</strong><small className="person-sub">{record.type || 'Tipo não informado'}</small></td><td>{record.documentDate ? dateShort(record.documentDate) : 'Não informada'}</td><td>{record.attachmentName || 'Sem anexo'}</td><td><button className="text-action" onClick={() => setActiveId(record.id)}>{active?.id === record.id ? 'Em consulta' : 'Consultar'}</button></td></tr>)}</tbody></table></div> : <Empty title="Nenhum registro encontrado" text={records.length ? 'Altere a busca para consultar outro registro.' : 'Não há registros demonstrativos para este estudante.'}/>}<small className="table-foot">Mostrando {shown.length} de {records.length} · somente nesta sessão local.</small></section>
      {active && <section className="panel restricted-record-detail"><div className="panel-title-row"><div><h2>Consulta do registro · {active.title}</h2><p>Registro local demonstrativo · {dateShort(active.createdAt)}</p></div><ShieldCheck size={17}/></div><strong className="record-subheading">Informações relevantes</strong><p>{active.relevant || 'Nenhuma informação adicional foi registrada.'}</p><strong className="record-subheading">Notas internas restritas</strong><p>{active.internalNotes || 'Nenhuma observação interna foi registrada.'}</p><div className="record-actions"><button className="button outline" onClick={() => beginForm(active)}>Editar registro</button><span>{active.attachmentName ? `Anexo não armazenado: ${active.attachmentName}` : 'Sem anexo. Registro confidencial demonstrativo.'}</span></div></section>}
      <section className="panel restricted-audit"><div className="panel-title-row"><div><h2>Acessos e alterações · exemplo de auditoria</h2><p>Eventos ilustrativos; não capturam acessos reais.</p></div></div><div className="table-wrap"><table><thead><tr><th>Quem</th><th>Quando</th><th>Ação</th></tr></thead><tbody>{active?.id === 'demo-record-1' ? <><tr><td>Usuário NAE</td><td>01/10/2026 · 10:20</td><td>Consultou o registro REG-001</td></tr><tr><td>Usuário NAE</td><td>01/10/2026 · 09:35</td><td>Alterou as observações internas</td></tr><tr><td>Usuário 2</td><td>01/10/2026 · 09:15</td><td>Acesso recusado · sem autorização</td></tr></> : <tr><td colSpan="3">Nenhum evento real está sendo coletado.</td></tr>}</tbody></table></div><small>Eventos fictícios · sem captura real de acessos.</small></section></div>
      <aside className="restricted-side"><section className="panel"><h2>Permissões por usuário / escopo</h2><p>Exemplo de autorização individual, apenas para a finalidade e os registros necessários.</p><div className="permission-example"><strong>Usuário NAE <span>Autorizada*</span></strong><p>Escopo: registros de {student.name}<br/>Ações: consultar e editar<br/>Finalidade: acompanhamento individual</p><small>* Autorização apenas ilustrativa; não há validação técnica.</small></div><p className="detail-caption">Vínculo institucional não concede acesso automaticamente ou irrestrito.</p><button className="button outline wide" disabled title="Controle de autorização não implementado">Revisar autorização</button></section><section className="panel denied-example"><h2><ShieldCheck size={16}/> Acesso recusado · exemplo</h2><p>Usuário 2 · sem autorização para estes registros.</p><p>Conteúdo restrito não exibido.</p><small>O aviso representa uma regra de interface, sem bloqueio de acesso no servidor.</small></section><section className="panel"><h2>Encaminhamento à Coordenação</h2><p>Registre estudante, motivo e contexto educacional necessários. O NAE encaminha; a Coordenação elabora a orientação pedagógica.</p><div className="info-box blue-box"><strong>Somente dados necessários e autorizados</strong><p>Não copie documentos, diagnósticos, CID, laudos ou histórico restrito. Nenhum envio real é feito.</p></div><button className="button outline wide" onClick={onReferrals}>Ver encaminhamentos</button></section><small className="restricted-footnote">NAE educacional · sem diagnóstico ou emissão de laudo.</small></aside></div>}
  </div>;
}

function AppointmentDetail({ appointment, onStudent, onStatus, onReferral }) {
  return <div className="detail-columns appointment-detail-columns">
    <div className="detail-stack">
      <section className="panel appointment-summary"><div className="panel-title-row"><div><h2>{appointment.student}</h2><p>{appointment.course} · {appointment.period} · Matrícula {appointment.enrollment}</p></div><button className="button outline" onClick={onStudent}>Abrir ficha do estudante</button></div><div className="appointment-facts"><Info label="Data e horário" value={`${dateShort(appointment.date)} · ${appointment.time} (${appointment.duration || 40} min)`}/><Info label="Local" value={appointment.location || 'Sala do NAE'}/><Info label="Responsável" value={appointment.responsible || 'Equipe NAE'}/><Info label="Motivo educacional" value={appointment.kind}/></div></section>
      <section className="panel"><h2>Registro do acompanhamento educacional</h2><p className="section-hint">Síntese e combinados de uso interno autorizado</p><div className="note-box">{appointment.note?.trim() || 'Nenhuma observação organizacional foi registrada. Registre somente combinados pedagógicos necessários, sem laudos, CID ou diagnóstico.'}</div></section>
      <section className="panel"><div className="panel-title-row"><div><h2>Encaminhamento à Coordenação</h2><p>O encaminhamento permanece local neste protótipo.</p></div></div><div className="info-box blue-box"><strong>Orientação de privacidade</strong><p>Compartilhe somente o contexto educacional necessário. Não inclua informações clínicas ou documentos sensíveis.</p></div><button className="button outline" onClick={onReferral}><FileText size={15}/>Registrar encaminhamento</button></section>
      <section className="panel"><h2>Histórico do acompanhamento</h2><div className="timeline-entry"><span className="timeline-dot"/><div><strong>Status atual: {appointment.status}</strong><small>{dateShort(appointment.date)} · {appointment.time} · registro demonstrativo</small></div></div><p className="detail-caption">Este protótipo não mantém trilha de auditoria nem histórico de alterações.</p></section>
    </div>
    <aside className="panel status-side"><h2>Acompanhamento</h2><label className="field">Status atual<select value={appointment.status} onChange={(e) => onStatus(appointment, e.target.value)}><option>Agendado</option><option>Em acolhimento</option><option>Em acompanhamento</option><option>Enc. registrado</option><option>Concluído</option><option>Remarcado</option></select></label><div className="status-sequence"><strong>Etapas disponíveis</strong><p>Agendado · Em acolhimento · Em acompanhamento · Enc. registrado · Concluído</p></div><div className="info-box"><strong>Dados autorizados</strong><p>O docente deve receber apenas adaptações práticas autorizadas, sem acesso a diagnóstico ou laudo.</p></div></aside>
  </div>;
}

function ReferralDetail({ referral, onStudent, onStatus }) {
  return <div className="detail-columns referral-detail-columns">
    <section className="panel referral-detail-main"><div className="panel-title-row"><div><h2>Resumo da solicitação</h2><p>Encaminhamento demonstrativo · {dateShort(referral.createdAt)}</p></div><Status value={referral.status}/></div><button className="text-action referral-student-link" onClick={onStudent}><UserRound size={15}/>{referral.student}{referral.className ? ` · Turma ${referral.className}` : ''}<ArrowRight size={14}/></button><dl className="referral-details-list"><dt>Motivo / apoio</dt><dd>{referral.subject || 'Apoio acadêmico'}</dd><dt>Contexto educacional</dt><dd>{referral.context || referral.note || 'Contexto não detalhado neste registro.'}</dd><dt>Setor destinatário</dt><dd>{referral.destination || 'Coordenação'}</dd><dt>Registro</dt><dd>{referral.responsible || 'Equipe NAE'} · status {referral.status}</dd></dl><div className="note-box"><strong>Apoio solicitado</strong><p>{referral.support || 'A solicitação de apoio não foi detalhada.'}</p><small>A Coordenação avalia o pedido; este sistema demonstrativo não aprova nem envia a solicitação.</small></div><div className="info-box blue-box"><strong>Limites do registro</strong><p>Dados fictícios. Sem envio externo, documentos clínicos, diagnóstico, CID ou resposta institucional.</p></div><div className="status-actions"><label className="field">Atualizar situação<select value={referral.status} onChange={(e) => onStatus(referral, e.target.value)}><option>Pendente</option><option>Visualizado</option><option>Concluído</option></select></label></div></section>
    <aside className="panel status-side"><h2>Histórico do registro</h2><div className="timeline-entry"><span className="timeline-dot"/><div><strong>Registro em {dateShort(referral.createdAt)}</strong><small>Setor destinatário: {referral.destination || 'Coordenação'}</small><small>Status demonstrativo: {referral.status}</small></div></div><div className="notice amber-notice"><Clock3 size={17}/><div><strong>{referral.status}</strong><small>Sem envio real, análise ou resposta da Coordenação.</small></div></div><button className="button outline wide" onClick={onStudent}>Abrir ficha do estudante</button></aside>
  </div>;
}

function AdminPage() {
  const roles = [
    { title: 'Estudante', description: 'Solicita atendimento e consulta seus próprios registros após validação institucional.', icon: UserRound },
    { title: 'Equipe NAE', description: 'Organiza agenda, acolhimentos e registros necessários ao acompanhamento.', icon: Accessibility },
    { title: 'Coordenação', description: 'Consulta solicitações autorizadas e orienta ações acadêmicas do curso.', icon: UsersRound },
    { title: 'Professor', description: 'Recebe orientações pedagógicas práticas autorizadas, sem dados clínicos.', icon: FileText },
  ];
  return <div className="admin-page"><section className="report-data-note"><Settings size={18}/><div><strong>PROPOSTA DE PERFIS · DEMONSTRAÇÃO</strong><span>Esta página documenta uma ideia de permissões. Nenhum acesso é autenticado ou controlado aqui.</span></div></section><section className="role-grid">{roles.map(({ title, description, icon: Icon }) => <article className="panel role-card" key={title}><span className="metric-icon blue"><Icon size={19}/></span><h2>{title}</h2><p>{description}</p></article>)}</section><section className="panel"><div className="panel-title-row"><div><h2>Princípios de acesso propostos</h2><p>Regras a validar com a instituição antes de qualquer implantação real.</p></div></div><div className="permission-list"><div><ShieldCheck size={17}/><span><strong>Menor privilégio</strong> Cada perfil acessa apenas as informações necessárias à sua função.</span></div><div><Eye size={17}/><span><strong>Separação de informação</strong> Registros de acolhimento não são relatórios clínicos; docentes recebem apenas orientação pedagógica autorizada.</span></div><div><ScrollText size={17}/><span><strong>Rastreabilidade</strong> Acesso e alterações reais exigiriam autenticação, autorização no servidor e trilha de auditoria protegida.</span></div></div></section><div className="report-privacy"><strong>Escopo demonstrativo</strong><p>Esta tela não cadastra usuários, concede permissões nem substitui os processos institucionais de proteção de dados.</p></div></div>;
}

function AuditPage() {
  const demoEntries = [
    { id: 'ev-1', user: 'Usuário NAE', date: '2026-10-01', time: '10:20', action: 'Consultou o registro', resource: 'REG-001', result: 'Sucesso · exemplo' },
    { id: 'ev-2', user: 'Usuário NAE', date: '2026-10-01', time: '09:35', action: 'Alterou observações', resource: 'REG-001', result: 'Sucesso · exemplo' },
    { id: 'ev-3', user: 'Usuário 2', date: '2026-10-01', time: '09:15', action: 'Tentativa de acesso', resource: 'Não exibido', result: 'Recusado · sem autorização' },
  ];
  const initial = { month: '2026-10', action: '', result: '', user: '' };
  const [draft, setDraft] = useState(initial);
  const [filters, setFilters] = useState(initial);
  const [queryFailed, setQueryFailed] = useState(false);
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const filtered = demoEntries.filter((entry) => (!filters.month || entry.date.startsWith(filters.month)) && (!filters.action || entry.action.toLocaleLowerCase('pt-BR').includes(filters.action.toLocaleLowerCase('pt-BR'))) && (!filters.result || (filters.result === 'Sucesso' ? entry.result.startsWith('Sucesso') : filters.result === 'Recusado' ? entry.result.startsWith('Recusado') : entry.result.startsWith('Erro'))) && (!filters.user || entry.user === filters.user));
  const clearFilters = () => { setDraft({ month: '', action: '', result: '', user: '' }); setFilters({ month: '', action: '', result: '', user: '' }); setQueryFailed(false); };
  return <div className="audit-page">
    <section className="report-data-note"><ShieldCheck size={18}/><div><strong>Auditoria administrativa do NAE</strong><span>Sem estudantes ou conteúdo restrito. Proteção, retenção e acesso precisam de validação institucional.</span></div></section>
    <form className="panel audit-filters" onSubmit={(event) => { event.preventDefault(); setFilters(draft); setQueryFailed(false); }}><div className="panel-title-row"><div><h2>Filtros da auditoria</h2></div></div><label className="field">Período<input type="month" value={draft.month} onChange={(event) => update('month', event.target.value)}/></label><label className="field">Ação<select value={draft.action} onChange={(event) => update('action', event.target.value)}><option value="">Consulta, alteração, acesso</option><option value="Consultou">Consulta</option><option value="Alterou">Alteração</option><option value="Tentativa">Acesso</option></select></label><label className="field">Resultado<select value={draft.result} onChange={(event) => update('result', event.target.value)}><option value="">Sucesso, recusado, erro</option><option>Sucesso</option><option>Recusado</option><option>Erro</option></select></label><label className="field">Usuário<select value={draft.user} onChange={(event) => update('user', event.target.value)}><option value="">Selecione um usuário</option><option>Usuário NAE</option><option>Usuário 2</option></select></label><div className="audit-filter-actions"><button className="button primary">Aplicar filtros</button><button type="button" className="button outline" onClick={clearFilters}>Limpar</button></div><small>Filtros ilustrativos · sem captura, consulta ou integração real.</small></form>
    <section className="panel audit-table-panel"><div className="panel-title-row"><div><h2>Registros da auditoria · exemplos fictícios</h2><p>Usuário, data, hora, ação e resultado. Sem observações, anexos, estudantes, diagnósticos ou justificativas sensíveis.</p></div></div>{queryFailed ? <div className="audit-state error-state"><ShieldCheck size={17}/><div><strong>Falha na consulta · estado ilustrativo</strong><span>Não foi possível consultar a auditoria de demonstração. Limpe os filtros e tente novamente.</span></div></div> : filtered.length ? <div className="table-wrap"><table><thead><tr><th>Quem</th><th>Data e hora</th><th>Ação</th><th>Recurso</th><th>Resultado</th></tr></thead><tbody>{filtered.map((entry) => <tr key={entry.id}><td>{entry.user}</td><td>{dateShort(entry.date)} · {entry.time}</td><td>{entry.action}</td><td>{entry.resource}</td><td><span className={`audit-result ${entry.result.startsWith('Recusado') ? 'denied' : 'success'}`}>{entry.result}</span></td></tr>)}</tbody></table></div> : <div className="audit-state"><CircleHelp size={17}/><div><strong>Sem registros encontrados</strong><span>Nenhum evento fictício corresponde ao período, usuário, ação ou resultado selecionado.</span></div></div>}<small className="audit-count">{filtered.length} evento(s) fictício(s) · sem conteúdo sensível.</small></section>
    <section className="panel audit-states-panel"><div className="panel-title-row"><div><h2>Estados visuais da auditoria</h2><p>Estados ilustrativos para apresentação.</p></div></div><div className="audit-state"><CircleHelp size={17}/><div><strong>Sem registros encontrados</strong><span>Nenhum evento de auditoria fictício encontrado para os filtros selecionados.</span></div></div><div className="audit-state error-state"><ShieldCheck size={17}/><div><strong>Falha na consulta</strong><span>Não foi possível consultar a auditoria de demonstração.</span></div><button className="button outline" onClick={() => setQueryFailed(true)}>Exibir estado de erro</button></div></section>
    <section className="report-privacy"><strong>Proteção e validação</strong><p>Acesso recusado não revela o recurso. Escopo, retenção e segurança dependem de validação institucional e implementação técnica.</p></section>
  </div>;
}

function Empty({ title, text }) { return <div className="empty-state"><span><CalendarDays size={20} /></span><strong>{title}</strong><p>{text}</p></div>; }

function Modal({ title, subtitle, onClose, children }) {
  useEffect(() => { const close = (event) => event.key === 'Escape' && onClose(); window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><h2 id="modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-button bordered" aria-label="Fechar" onClick={onClose}><X size={18} /></button></div>{children}</section></div>;
}

function AppointmentForm({ students, date, initialStudentId = '', onSave, onCancel, busy }) {
  const [form, setForm] = useState({ studentId: initialStudentId, kind: '', date, time: '', duration: '40', location: 'Sala do NAE', note: '' });
  const [slots, setSlots] = useState([]); const [slotError, setSlotError] = useState('');
  useEffect(() => { setForm((f) => ({ ...f, date })); }, [date]);
  useEffect(() => { api(`/api/appointments?date=${form.date}`).then((items) => { const taken = new Set(items.map((x) => x.time)); setSlots(['08:00','08:40','09:20','10:00','10:40','11:20','13:20','14:00','14:40','15:20','16:00'].filter((x) => !taken.has(x))); }).catch((e) => setSlotError(e.message)); }, [form.date]);
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const submit = (e) => { e.preventDefault(); onSave(form); };
  return <form className="form-layout" onSubmit={submit}><div className="form-section"><h3>Dados do acolhimento</h3><label className="field full">Estudante <span>*</span><select required value={form.studentId} onChange={(e) => update('studentId', e.target.value)}><option value="">Buscar estudante por nome ou matrícula</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.enrollment} · {s.course}</option>)}</select></label><label className="field">Motivo educacional <span>*</span><select required value={form.kind} onChange={(e) => update('kind', e.target.value)}><option value="">Selecione uma opção</option>{['Organização dos estudos','Adaptação acadêmica','Nivelamento','Apoio à aprendizagem','Orientação pedagógica','Outro assunto acadêmico'].map((x) => <option key={x}>{x}</option>)}</select></label><label className="field">Responsável autorizado <input value="Equipe NAE" readOnly /></label><label className="field">Data <span>*</span><input type="date" required min={todayISO()} value={form.date} onChange={(e) => update('date', e.target.value)} /></label><label className="field">Horário disponível <span>*</span><select required value={form.time} onChange={(e) => update('time', e.target.value)}><option value="">Selecione um horário</option>{slots.map((x) => <option key={x}>{x}</option>)}</select></label><label className="field">Duração<select value={form.duration} onChange={(e) => update('duration', e.target.value)}><option value="30">30 minutos</option><option value="40">40 minutos</option><option value="50">50 minutos</option></select></label><label className="field">Local<input value={form.location} onChange={(e) => update('location', e.target.value)} /></label><label className="field full">Observação para a equipe <small>Não registre laudos, CID ou informações clínicas neste campo.</small><textarea value={form.note} onChange={(e) => update('note', e.target.value)} placeholder="Somente informações necessárias à organização do atendimento." rows="3" /></label></div>
    <div className="form-side"><div className="info-box"><strong>Antes de confirmar</strong><p>Selecione estudante e responsável. A disponibilidade é ilustrativa e precisa ser validada com a agenda real do NAE.</p><p>Este protótipo não envia confirmação por e-mail ou WhatsApp.</p></div>{slotError && <div className="form-error">{slotError}</div>}{!students.length && <div className="form-error">Cadastre um estudante antes de criar um atendimento.</div>}</div>
    <div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy || !students.length}><Check size={16} />{busy ? 'Salvando…' : 'Confirmar atendimento'}</button></div></form>;
}

function StudentForm({ onSave, onCancel, busy }) {
  const [form, setForm] = useState({ name: '', enrollment: '', course: '', period: '', email: '', phone: '' });
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  return <form className="form-layout" onSubmit={(e) => { e.preventDefault(); onSave(form); }}><div className="form-section"><h3>Dados cadastrais</h3><label className="field full">Nome completo <span>*</span><input required maxLength="100" value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="Digite o nome completo" /></label><label className="field">Matrícula <span>*</span><input required inputMode="numeric" pattern="[0-9]+" value={form.enrollment} onChange={(e) => update('enrollment', e.target.value)} placeholder="Somente números" /></label><label className="field">Curso <span>*</span><input required value={form.course} onChange={(e) => update('course', e.target.value)} placeholder="Selecione ou informe o curso" /></label><label className="field">Período <input value={form.period} onChange={(e) => update('period', e.target.value)} placeholder="Ex.: 4º período" /></label><label className="field">E-mail institucional<input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="nome@dominio.edu.br" /></label><label className="field">Telefone<input type="tel" value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="(79) 90000-0000" /></label></div>
    <div className="form-side"><div className="info-box"><strong>Privacidade e finalidade</strong><p>Cadastre somente informações acadêmicas e de contato necessárias ao acompanhamento.</p><p>Laudos, CID e diagnósticos não fazem parte desta tela.</p><p>Dados demonstrativos ficam neste ambiente; não informe dados reais de estudantes.</p></div></div>
    <div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy}><Check size={16} />{busy ? 'Salvando…' : 'Cadastrar estudante'}</button></div></form>;
}

function Details({ item, onStatus, onReferralStatus, onClose }) {
  if (item.kind === 'student') return <div className="details-body"><div className="details-status"><Status value={item.status} /><span>Matrícula {item.enrollment}</span></div><div className="details-grid"><Info label="Curso" value={item.course} /><Info label="Período" value={item.period} /><Info label="E-mail" value={item.email || 'Não informado'} /><Info label="Telefone" value={item.phone || 'Não informado'} /><Info label="Cadastro" value={dateShort(item.createdAt)} /></div><div className="privacy-note"><ShieldCheck size={16} /><span>Ficha acadêmica demonstrativa. Sem laudos, CID ou diagnóstico clínico.</span></div><div className="form-actions"><button className="button outline" onClick={onClose}>Fechar</button></div></div>;
  if (item.kind === 'referral') return <div className="details-body"><div className="details-status"><Status value={item.status} /><span>{item.destination}</span></div><div className="details-grid"><Info label="Estudante" value={item.student} /><Info label="Curso" value={item.course} /><Info label="Assunto" value={item.subject} /><Info label="Data" value={dateShort(item.createdAt)} /></div><div className="info-box"><strong>Histórico demonstrativo</strong><p>{item.note}</p><p>Nenhuma mensagem foi enviada. Em produção, o acesso deve ser controlado por perfil, e as orientações ao docente não podem conter dados clínicos.</p></div><div className="form-actions"><button className="button outline" onClick={onClose}>Fechar</button>{item.status === 'Pendente' && <button className="button primary" onClick={() => onReferralStatus(item, 'Visualizado')}><Eye size={16} />Marcar visualizado</button>}{item.status === 'Visualizado' && <button className="button primary" onClick={() => onReferralStatus(item, 'Concluído')}><Check size={16} />Concluir</button>}</div></div>;
  return <div className="details-body"><div className="details-status"><Status value={item.status} /><span>{item.course} · {item.period}</span></div><div className="details-grid"><Info label="Estudante" value={item.student} /><Info label="Matrícula" value={item.enrollment} /><Info label="Motivo educacional" value={item.kind} /><Info label="Responsável" value={item.responsible} /><Info label="Data e horário" value={`${dateShort(item.date)} · ${item.time}`} /><Info label="Local" value={item.location} /></div>{item.note && <div className="info-box"><strong>Observação organizacional</strong><p>{item.note}</p></div>}<div className="info-box blue-box"><strong>Limite de informação</strong><p>Esta ficha não armazena laudo, CID ou diagnóstico. O professor recebe somente adaptações práticas autorizadas.</p></div><label className="field">Atualizar situação<select defaultValue={item.status} onChange={(e) => onStatus(item, e.target.value)}><option>Agendado</option><option>Em acolhimento</option><option>Em acompanhamento</option><option>Enc. registrado</option><option>Concluído</option><option>Remarcado</option></select></label><div className="form-actions"><button className="button outline" onClick={onClose}>Fechar</button></div></div>;
}
function Info({ label, value }) { return <div className="detail-info"><span>{label}</span><strong>{value}</strong></div>; }

export default App;
