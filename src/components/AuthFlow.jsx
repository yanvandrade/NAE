import { useEffect, useId, useState } from 'react';
import { CircleAlert, Eye, EyeOff, ShieldCheck, UsersRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { HelpButton } from './Help.jsx';

const emptyRequest = { category: 'Equipe NAE', name: '', email: '', phone: '', identification: '', course: '', password: '' };

function Brand() {
  return <aside className="auth-brand">
    <div className="auth-brand-logo"><span><UsersRound size={23} /></span><strong>NAE</strong></div>
    <small>Acolher. Orientar. Incluir.</small>
    <div className="auth-brand-message"><h1>Núcleo de Apoio ao<br />Estudante</h1><p>Um espaço de acolhimento, orientação e inclusão na vida acadêmica.</p><hr /><p>O cuidado também está na informação que compartilhamos.</p><small>Acesso conforme as autorizações de cada conta.</small></div>
    <div className="auth-institution"><strong>UNINASSAU</strong><span>Aracaju · NAE</span></div>
  </aside>;
}

export default function AuthFlow({ view, setView, onComplete }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [request, setRequest] = useState(emptyRequest);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState(null);
  const demo = mode === 'demo';
  const emailId = useId();
  const passwordId = useId();
  useEffect(() => {
    const controller = new AbortController();
    api('/api/auth/config', { signal: controller.signal }).then((config) => {
      if (controller.signal.aborted) return;
      setMode(config.mode || 'approved');
      if (config.mode === 'demo') {
        setEmail((current) => current || 'teste@exemplo.com');
        setPassword((current) => current || '123');
      }
    }).catch((cause) => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, []);
  const changeView = (next) => { setView(next); setError(''); };
  const submitLogin = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try { const result = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: email.trim(), password }) }); onComplete(result.user); }
    catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };
  const submitRequest = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const result = await api('/api/access-requests', { method: 'POST', body: JSON.stringify(request) });
      setReceipt(result); setRequest((current) => ({ ...current, password: '' })); changeView('request-sent');
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };
  const field = (key, value) => setRequest((current) => ({ ...current, [key]: value }));

  return <div className={`auth-shell auth-login-shell ${view.startsWith('request') ? 'auth-request-shell' : ''}`}><a className="skip-link" href="#access-main" onClick={() => document.getElementById('access-main')?.focus()}>Pular para o acesso</a><Brand />
    {view === 'request' ? <main className="auth-request-main" id="access-main" tabIndex={-1}><div className="auth-breadcrumb">NAE / Acesso / Solicitar cadastro</div>
      <div className="auth-request-heading"><h1>Solicitar cadastro</h1><p>O administrador confere o vínculo institucional antes de liberar o acesso.</p></div>
      <form className="auth-request-form" onSubmit={submitRequest}>
        <label className="field full">Categoria declarada *<select value={request.category} onChange={(event) => field('category', event.target.value)}>{['Aluno', 'Professor', 'Equipe NAE', 'Coordenador'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="field full">Nome completo *<input autoComplete="name" required maxLength={100} value={request.name} onChange={(event) => field('name', event.target.value)} /></label>
        <label className="field full">E-mail institucional *<input autoComplete="email" type="email" required maxLength={254} value={request.email} onChange={(event) => field('email', event.target.value)} /></label>
        <label className="field">Telefone com DDD *<input autoComplete="tel" type="tel" required maxLength={25} value={request.phone} onChange={(event) => field('phone', event.target.value)} /></label>
        <label className="field">Matrícula / identificação *<input required maxLength={60} value={request.identification} onChange={(event) => field('identification', event.target.value)} /></label>
        <label className="field full">Curso / setor *<input required maxLength={120} value={request.course} onChange={(event) => field('course', event.target.value)} /></label>
        <label className="field full">Crie sua senha *<input autoComplete="new-password" type="password" required minLength={12} maxLength={128} value={request.password} onChange={(event) => field('password', event.target.value)} /><small>No mínimo 12 caracteres, com maiúscula, minúscula, número e símbolo. O acesso depende da aprovação.</small></label>
        {error && <p className="form-error full" role="alert">{error}</p>}
        <div className="request-actions"><button type="button" className="button outline" onClick={() => changeView('login')}>Voltar ao login</button><button className="button primary" disabled={busy}>{busy ? 'Enviando…' : 'Enviar solicitação'}</button></div>
        <HelpButton topic="acesso">Ajuda sobre acesso</HelpButton>
      </form>
    </main> : view === 'request-sent' && receipt ? <main className="auth-request-main" id="access-main" tabIndex={-1}><div className="auth-request-heading"><h1>Solicitação registrada</h1><p>Guarde seu protocolo. O acesso permanece bloqueado até a aprovação.</p></div><section className="request-confirmation"><div className="request-confirmation-title"><h2>{receipt.protocol || receipt.id}</h2><span>Aguardando aprovação</span></div><p>{request.name}</p><p>{request.email}</p><p>O administrador conferirá o vínculo, o perfil e as permissões necessárias.</p><button className="button outline" onClick={() => changeView('login')}>Voltar ao login</button></section></main>
      : <main className="auth-main" id="access-main" tabIndex={-1}><div className="auth-breadcrumb">NAE / Acesso</div><div className="auth-card-wrap"><section className="auth-card">
        <h2>{view === 'recovery' ? 'Recuperação de acesso' : demo ? 'Acessar demonstração' : 'Acesso restrito'}</h2>
        {view === 'recovery' ? <><p>Solicite a recuperação ao administrador responsável pelo NAE.</p><div className="auth-success"><ShieldCheck size={21} /><p>O envio de recuperação por e-mail ainda depende da integração institucional.</p></div><button className="button outline wide" onClick={() => changeView('login')}>Voltar ao login</button></> : <>
          <p>{demo ? 'Por enquanto, entre com qualquer e-mail e senha para testar o NAE.' : 'Entre com sua conta aprovada.'}</p>
          {error && <div className="auth-alert" role="alert"><CircleAlert size={20} /><p>{error}</p></div>}
          <form onSubmit={submitLogin}>
            <label className="field" htmlFor={emailId}>{demo ? 'E-mail *' : 'E-mail institucional *'}<input id={emailId} autoFocus autoComplete="username" type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder={demo ? 'teste@exemplo.com' : 'seu.email@instituicao.edu.br'} /></label>
            <div className="field"><label htmlFor={passwordId}>Senha *</label><div className="password-input"><input id={passwordId} autoComplete="current-password" type={showPassword ? 'text' : 'password'} required maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /><button type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword((current) => !current)}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button></div></div>
            <button className="button primary wide auth-submit" disabled={busy || !mode}>{busy ? 'Entrando…' : 'Entrar'}</button>
          </form>
          {!demo && <><button className="auth-link" onClick={() => changeView('recovery')}>Recuperar acesso</button><button className="button outline wide" onClick={() => changeView('request')}>Solicitar cadastro</button></>}
          <HelpButton topic={demo ? 'demonstracao' : 'acesso'}>Ajuda sobre acesso</HelpButton>
        </>}
      </section></div></main>}
  </div>;
}
