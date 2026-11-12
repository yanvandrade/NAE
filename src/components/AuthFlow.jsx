import { useId, useState } from 'react';
import { Check, CircleAlert, CircleHelp, Eye, EyeOff, LayoutDashboard, ShieldCheck, UsersRound } from 'lucide-react';

const categories = ['Aluno', 'Professor', 'Equipe NAE', 'Coordenador'];
const emptyRequest = { category: 'Aluno', name: '', email: '', phone: '', identification: '', course: '' };

function Brand() {
  return <aside className="auth-brand">
    <div className="auth-brand-logo"><span><UsersRound size={23} /></span><strong>NAE</strong></div>
    <small>Acolher. Orientar. Incluir.</small>
    <div className="auth-brand-message"><h1>Núcleo de Apoio ao<br />Estudante</h1><p>Um espaço de acolhimento, orientação e inclusão na vida acadêmica.</p><hr /><p>O cuidado também está na informação que compartilhamos.</p><small>Acesso responsável, conforme as autorizações de cada usuário.</small></div>
    <div className="auth-institution"><strong>UNINASSAU</strong><span>Aracaju · 2026.2</span></div>
  </aside>;
}

function ProfileHeader() {
  return <header className="auth-topbar"><div><span className="auth-brand-logo"><span><UsersRound size={22} /></span><strong>NAE</strong><small>/ UNINASSAU</small></span><small>Acolher. Orientar. Incluir.</small></div><span>Núcleo de Apoio ao Estudante</span></header>;
}

export default function AuthFlow({ view, setView, onComplete, onExit }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [profile, setProfile] = useState('Atendimento NAE');
  const [authorized, setAuthorized] = useState(true);
  const [info, setInfo] = useState('');
  const [request, setRequest] = useState(emptyRequest);
  const [requestDate, setRequestDate] = useState('');
  const [requestError, setRequestError] = useState('');
  const emailId = useId();
  const passwordId = useId();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const loginHasError = submitted || view === 'error';
  const changeView = (next) => { setView(next); setInfo(''); };
  const submitLogin = (event) => {
    event.preventDefault();
    setSubmitted(true);
    if (validEmail && password.trim()) { setAuthorized(true); changeView('profiles'); }
  };
  const submitRecovery = (event) => { event.preventDefault(); setRecoverySent(true); };
  const updateRequest = (key, value) => { setRequest((current) => ({ ...current, [key]: value })); setRequestError(''); };
  const submitRequest = (event) => {
    event.preventDefault();
    if (!request.name.trim() || !request.course.trim() || !request.identification.trim()) { setRequestError('Confira nome, matrícula / identificação e curso / setor.'); return; }
    if (!/^\d{10,11}$/.test(request.phone.replace(/\D/g, ''))) { setRequestError('Informe um telefone com DDD e 10 ou 11 dígitos.'); return; }
    if (request.category === 'Aluno' && !/^\d+$/.test(request.identification.trim())) { setRequestError('Informe uma matrícula numérica para o estudante.'); return; }
    setRequestDate(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date()));
    changeView('request-sent');
  };

  if (view === 'profiles') return <div className="auth-shell auth-profile-shell">
    <ProfileHeader />
    <main className="profile-select-content">
      <div className="auth-state-banner"><ShieldCheck size={20} />{authorized ? 'Sessão demonstrativa · perfis autorizados de exemplo' : 'Nenhum perfil autorizado'}</div>
      <h1>{authorized ? 'Selecione seu perfil' : 'Nenhum perfil autorizado para esta conta'}</h1>
      <p className="auth-subtitle">{authorized ? 'Selecione um dos perfis de demonstração para acessar o painel.' : 'O acesso depende das permissões vinculadas à sua conta.'}</p>
      {authorized ? <div className="profile-choice-grid">
        {[{ name: 'Atendimento NAE', icon: UsersRound, text: 'Acolhimento, acompanhamento e registro de demandas à Coordenação, no escopo autorizado.' }, { name: 'Gestão do NAE', icon: LayoutDashboard, text: 'Gestão e acompanhamento dos atendimentos, no escopo autorizado.' }].map(({ name, icon: Icon, text }) => <button key={name} className={`profile-choice ${profile === name ? 'chosen' : ''}`} onClick={() => setProfile(name)} aria-pressed={profile === name}><span className="choice-icon"><Icon size={22} /></span><div><strong>{name}</strong><small>Previamente autorizado · exemplo fictício</small><p>{text}</p><b>{profile === name ? <><Check size={15} />Selecionado</> : 'Selecionar perfil'}</b></div></button>)}
      </div> : <section className="unauthorized-example"><h2>Solicite revisão à instituição</h2><p>Esta conta não possui autorização para acessar o NAE. Recursos e dados restritos não são exibidos.</p></section>}
      <div className="auth-state-banner profile-permission-note"><ShieldCheck size={21} /><div><strong>Acesso sujeito à autorização institucional</strong><button className="button outline" onClick={() => setInfo(info === 'authorization' ? '' : 'authorization')}><CircleHelp size={14} />Como funciona a autorização</button></div></div>
      {info === 'authorization' && <p className="auth-info-response" role="status">A autorização depende da instituição e deve considerar usuário, recurso, ação e finalidade. A escolha de um perfil nesta demonstração não concede permissões reais.</p>}
      <div className="auth-data-note"><span>Cuidado com a informação</span><button className="button outline" onClick={() => setInfo(info === 'teaching' ? '' : 'teaching')}><CircleHelp size={14} />Limites do acesso docente</button></div>
      {info === 'teaching' && <p className="auth-info-response" role="status">Professores devem receber somente orientações pedagógicas práticas autorizadas, sem laudos, diagnósticos, CID ou histórico restrito.</p>}
      <div className="auth-profile-actions">{authorized && <button className="button primary" onClick={() => onComplete(profile)}>Continuar com {profile}</button>}<button className="button outline" onClick={onExit}>Sair da sessão</button></div>
      <div className="profile-demo-controls">{authorized ? <button className="auth-link" onClick={() => { setAuthorized(false); setInfo(''); }}>Simular ausência de perfil autorizado</button> : <button className="auth-link" onClick={() => setAuthorized(true)}>Voltar à seleção demonstrativa</button>}<span>Protótipo demonstrativo · sem autenticação real.</span></div>
    </main>
  </div>;

  if (view === 'request' || view === 'request-sent') return <div className="auth-shell auth-login-shell auth-request-shell">
    <Brand />
    <main className="auth-request-main"><div className="auth-breadcrumb">NAE / Acesso / {view === 'request-sent' ? 'Solicitação de cadastro' : 'Cadastrar no sistema NAE'}</div>
      <div className="auth-request-heading"><h1>{view === 'request-sent' ? 'Solicitação enviada' : 'Solicitar cadastro'}</h1><p>{view === 'request-sent' ? 'Estado visual de confirmação. A solicitação permanece pendente de análise por um responsável autorizado.' : 'Preencha seus dados institucionais. A solicitação será analisada na Administração antes de qualquer liberação de acesso.'}</p></div>
      <div className="auth-request-demo"><strong>Demonstração visual · dados fictícios</strong><p>Sem criação real de conta, gravação, autenticação ou envio. E-mail, WhatsApp e sistemas institucionais não integrados.</p></div>
      {view === 'request' ? <form className="auth-request-form" onSubmit={submitRequest}>
        <fieldset className="request-categories"><legend>Categoria do solicitante *</legend><div>{categories.map((category) => <label key={category} className={request.category === category ? 'selected' : ''}><input type="radio" name="request-category" value={category} checked={request.category === category} onChange={() => updateRequest('category', category)} />{category}</label>)}</div><small>A categoria é informada somente aqui; não define perfil, permissões ou acesso automático.</small></fieldset>
        <label className="field full">Nome completo *<input required maxLength="100" value={request.name} onChange={(event) => updateRequest('name', event.target.value)} placeholder="Nome completo" /></label>
        <label className="field full">E-mail institucional *<input type="email" required maxLength="254" value={request.email} onChange={(event) => updateRequest('email', event.target.value)} placeholder="seu.email@instituicao.edu.br" /></label>
        <label className="field">Telefone com DDD *<input type="tel" required maxLength="25" value={request.phone} onChange={(event) => updateRequest('phone', event.target.value)} placeholder="(79) 90000-0000" /></label>
        <label className="field">Matrícula / identificação *<input required maxLength="60" value={request.identification} onChange={(event) => updateRequest('identification', event.target.value)} placeholder="Informe sua identificação" /></label>
        <label className="field full">Curso / setor *<input required maxLength="120" value={request.course} onChange={(event) => updateRequest('course', event.target.value)} placeholder="Informe o curso ou setor" /></label>
        <small className="request-fields-note">* Campos obrigatórios. Aluno: matrícula e curso. Professor, equipe NAE ou coordenador: identificação e curso/setor de atuação. O vínculo será conferido por responsável autorizado.</small>
        <div className="auth-request-demo request-validation"><strong>Validação e privacidade</strong><p>Confira nome, formato do e-mail institucional e telefone com DDD. Se houver erro, o campo deverá ser corrigido antes do envio. Informe apenas dados necessários à análise; não inclua CPF, laudos ou informações de saúde.</p></div>
        {requestError && <p className="auth-request-error" role="alert">{requestError}</p>}
        <div className="request-actions"><button className="button outline" type="button" onClick={() => changeView('login')}>Voltar ao login</button><button className="button primary">Enviar solicitação</button></div><small className="request-fields-note">Envio apenas ilustrativo. Não há criação de conta nem envio de mensagens.</small>
      </form> : <>
        <section className="request-confirmation"><div className="request-confirmation-title"><h2>SOL-0042</h2><span>Aguardando aprovação</span></div><dl><div><dt>Nome completo</dt><dd>{request.name}</dd></div><div><dt>Categoria declarada</dt><dd>{request.category}</dd></div><div className="full"><dt>E-mail institucional</dt><dd>{request.email}</dd></div><div><dt>Telefone</dt><dd>{request.phone}</dd></div><div><dt>Data da solicitação</dt><dd>{requestDate}</dd></div><div><dt>Matrícula / identificação</dt><dd>{request.identification}</dd></div><div><dt>Curso / setor</dt><dd>{request.course}</dd></div></dl></section>
        <section className="request-confirmation request-stages"><h2>Etapas da solicitação</h2><div><strong>Solicitação → Recebida · {requestDate}</strong><small>Dados da solicitação reunidos para conferência.</small></div><div><strong>Análise por responsável → Aguardando aprovação</strong><small>O responsável autorizado confere o vínculo e define o perfil e o escopo mínimo.</small></div><div><strong>Liberação de acesso → Ainda não liberado</strong><small>Somente após aprovação e conclusão do processo. A categoria não libera acesso.</small></div><aside><strong>Enquanto pendente, você ainda não tem acesso</strong><p>Guarde o protocolo SOL-0042. Esta demonstração não consulta o andamento e não envia avisos por e-mail ou WhatsApp.</p></aside><button className="button outline wide" onClick={() => changeView('login')}>Voltar ao login</button></section>
      </>}
    </main>
  </div>;

  return <div className="auth-shell auth-login-shell"><Brand /><main className="auth-main"><div className="auth-breadcrumb">NAE / Acesso{view === 'recovery' ? ' restrito / Recuperação de senha' : loginHasError ? ' / Erro e validação' : ''}</div><div className="auth-card-wrap">
    {view === 'recovery' ? <section className="auth-card recovery-card"><span className="auth-overline">PROPOSTA VISUAL · SEM ENVIO REAL</span><h2>Recuperação de senha</h2><p>Para profissionais autorizados do NAE. Use seu e-mail institucional.</p><form onSubmit={submitRecovery}><label className="field">E-mail institucional<input autoFocus type="email" required value={email} onChange={(event) => { setEmail(event.target.value); setRecoverySent(false); }} placeholder="seu.email@instituicao.edu.br" /></label><button className="button primary wide">Solicitar orientações</button></form><div className="auth-success" role={recoverySent ? 'status' : undefined}><ShieldCheck size={21} /><div><strong>Resposta prevista · exemplo</strong><p>{recoverySent ? 'Nenhuma mensagem foi enviada. Em uma implementação, a resposta deve ser igual para qualquer endereço, conforme a política institucional.' : 'Exemplo sem envio real. Na implementação, a resposta deve ser igual para qualquer endereço, conforme a política institucional.'}</p></div></div><button className="button outline wide" onClick={() => { changeView('login'); setSubmitted(false); }}>Voltar ao login</button></section>
      : <section className={`auth-card ${loginHasError ? 'auth-error-card' : ''}`}><h2>Acesso restrito</h2><p>Para usuários com cadastro aprovado e permissões autorizadas.</p>{loginHasError ? <><div className="auth-alert" role="alert"><CircleAlert size={21} /><div><strong>Estado A · falha de acesso</strong><p>Não foi possível entrar. Confira e-mail e senha e tente novamente.</p></div></div><span className="auth-validation-caption">Estado B · campos inválidos</span></> : <div className="auth-exclusive"><strong>Direcionamento automático</strong><span>Após entrar, sua conta será direcionada automaticamente conforme suas permissões autorizadas.</span></div>}
        <form onSubmit={submitLogin} noValidate><label className={`field ${loginHasError && !validEmail ? 'field-invalid' : ''}`} htmlFor={emailId}>E-mail institucional {!loginHasError && '*'}<input id={emailId} autoFocus autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={loginHasError ? 'Digite seu e-mail institucional' : 'seu.email@instituicao.edu.br'} aria-invalid={loginHasError && !validEmail} />{loginHasError && !validEmail && <small className="field-error">Informe um e-mail institucional válido.</small>}</label>
          <div className={`field ${loginHasError && !password.trim() ? 'field-invalid' : ''}`}><label htmlFor={passwordId}>Senha {!loginHasError && '*'}</label><div className="password-input"><input id={passwordId} aria-label="Senha" autoComplete="current-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={loginHasError ? 'Digite sua senha' : '••••••••••••'} aria-invalid={loginHasError && !password.trim()} />{loginHasError && !password.trim() && <small className="field-error">Informe sua senha.</small>}<button type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword((current) => !current)}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}<span>{showPassword ? 'Ocultar senha' : 'Mostrar senha'}</span></button></div></div><button className="button primary wide auth-submit">Entrar</button>
        </form><button className="button primary wide auth-recovery-link" onClick={() => { changeView('recovery'); setRecoverySent(false); }}>Recuperação de senha</button>{!loginHasError && <><small className="auth-card-note">Sem autenticação real. A recuperação não envia e-mail.</small><button className="button primary wide auth-register-link" onClick={() => changeView('request')}>Cadastrar no sistema NAE</button></>}
      </section>}
  </div></main></div>;
}
