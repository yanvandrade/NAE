import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import Modal from './Modal.jsx';
import { HelpButton } from './Help.jsx';
import { api } from '../lib/api.js';
import { allowedProfilePermissions, permissionGroups, profileOptions } from '../lib/permissions.js';

const eventMoment = (value) => value ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
function Heading({ title, subtitle }) {
  return <header className="administration-heading"><nav aria-label="Caminho da página">NAE / {title}</nav><h1>{title}</h1><p>{subtitle}</p></header>;
}
function PermissionFields({ values, onChange, disabled, profile }) {
  const toggle = (permission) => {
    const next = values.includes(permission) ? values.filter((value) => value !== permission) : [...values, permission];
    onChange(next);
  };
  const allowed = allowedProfilePermissions(profile);
  return <div className="privilege-groups">{permissionGroups.map(([name, options]) => [name, options.filter(([permission]) => allowed.includes(permission))]).filter(([, options]) => options.length).map(([name, options]) => <fieldset key={name}><legend>{name}</legend>{options.map(([permission, label]) => <label className="privilege-option" key={permission}><input type="checkbox" disabled={disabled} checked={values.includes(permission)} onChange={() => toggle(permission)} /><span>{label}</span></label>)}</fieldset>)}</div>;
}

export function AdminPage({ onNotify, currentUser, onUserChanged }) {
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const [draft, setDraft] = useState({ profile: 'Equipe NAE', permissions: [], reason: '', bindingConfirmed: false });
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [editorError, setEditorError] = useState('');

  const load = async (signal) => {
    const [accounts, incoming] = await Promise.all([api('/api/admin/users', { signal }), api('/api/admin/access-requests', { signal })]);
    if (!signal?.aborted) { setUsers(accounts); setRequests(incoming); setError(''); }
  };
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch((cause) => { if (!controller.signal.aborted) setError(cause.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const visible = users.filter((user) => (!filter || user.status === filter) && `${user.name} ${user.email} ${user.profile}`.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
  const pending = requests.filter((request) => request.status === 'Pendente');
  const edit = (item, kind) => {
    setEditor({ ...item, kind });
    setDraft({ profile: kind === 'request' ? 'Equipe NAE' : item.profile, permissions: kind === 'request' ? [] : item.permissions || [], reason: '', bindingConfirmed: false });
    setEditorError(''); setConfirm('');
  };
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const askConfirmation = (action) => {
    if (!draft.reason.trim()) { setEditorError('Informe a justificativa antes de confirmar.'); return; }
    if (action === 'approve' && !draft.bindingConfirmed) { setEditorError('Confirme a conferência do vínculo institucional.'); return; }
    setEditorError(''); setConfirm(action);
  };
  const save = async () => {
    if (busy || !editor || !confirm) return;
    setBusy(true); setEditorError('');
    try {
      const body = { ...draft, ...(editor.kind === 'request' ? { decision: confirm } : { status: confirm === 'revoke' ? 'Revogado' : confirm === 'reactivate' ? 'Ativo' : editor.status }) };
      const result = await api(editor.kind === 'request' ? `/api/admin/access-requests/${editor.id}` : `/api/admin/users/${editor.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      if (editor.id === currentUser?.id) onUserChanged?.(result.user || result);
      setEditor(null); setConfirm('');
      try { await load(); } catch (cause) { setError(`A alteração foi salva. Não foi possível atualizar a lista: ${cause.message}`); }
      onNotify?.(confirm === 'revoke' ? `Conta revogada e sessões da conta encerradas.${currentUser?.demo ? ' O acesso de demonstração continua aberto.' : ''}` : 'Alteração salva e registrada na Auditoria.');
    } catch (cause) { setEditorError(cause.message); }
    finally { setBusy(false); }
  };

  return <div className="administration-workspace access-management">
    <Heading title="Administração de usuários" subtitle="Analise solicitações, gerencie privilégios e revogue acessos." />
    <div className="administration-toolbar"><HelpButton topic="acesso">Ajuda sobre autorizações</HelpButton><button className="button outline" disabled={busy} onClick={() => { setLoading(true); load().catch((cause) => setError(cause.message)).finally(() => setLoading(false)); }}><RefreshCw size={15} />Atualizar</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading && <p role="status">Carregando contas…</p>}
    <div className="metric-grid administration-metrics"><div className="metric-card"><div><span>Acessos ativos</span><strong>{users.filter((user) => user.status === 'Ativo').length}</strong></div><ShieldCheck size={22} /></div><div className="metric-card"><div><span>Solicitações pendentes</span><strong>{pending.length}</strong></div><Search size={22} /></div><div className="metric-card"><div><span>Acessos revogados</span><strong>{users.filter((user) => user.status === 'Revogado').length}</strong></div></div></div>
    <section className="panel administration-panel administration-requests"><h2>Solicitações de cadastro</h2>
      {pending.length ? <div className="table-wrap"><table><thead><tr><th>Solicitante</th><th>Categoria declarada</th><th>Recebida em</th><th>Ação</th></tr></thead><tbody>{pending.map((request) => <tr key={request.id}><td><strong>{request.name}</strong><small className="administration-cell-small">{request.email}</small></td><td>{request.category}</td><td>{eventMoment(request.createdAt)}</td><td><button className="button outline" onClick={() => edit(request, 'request')}>Analisar solicitação</button></td></tr>)}</tbody></table></div> : !loading && <p className="administration-empty">Nenhuma solicitação pendente.</p>}
    </section>
    <section className="panel administration-panel administration-users"><h2>Usuários e privilégios</h2>
      <div className="administration-user-filters"><label className="field">Buscar usuário<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, e-mail ou perfil" /></label><label className="field">Situação<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="">Todas</option><option>Ativo</option><option>Revogado</option></select></label></div>
      <div className="table-wrap"><table><thead><tr><th>Usuário</th><th>Perfil</th><th>Situação</th><th>Privilégios</th><th>Ação</th></tr></thead><tbody>{visible.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><small className="administration-cell-small">{user.email}</small></td><td>{user.profile}</td><td><span className={`administration-badge ${user.status === 'Revogado' ? 'is-amber' : ''}`}>{user.status}</span></td><td>{user.permissions?.length || 0} permissões</td><td><button className="button outline" onClick={() => edit(user, 'user')}>Gerenciar privilégios</button></td></tr>)}</tbody></table></div>
      {!visible.length && !loading && <p className="administration-empty">Nenhum usuário encontrado.</p>}
    </section>
    {requests.some((item) => item.status !== 'Pendente') && <section className="panel administration-panel"><h2>Solicitações analisadas</h2><div className="table-wrap"><table><thead><tr><th>Protocolo</th><th>Solicitante</th><th>Decisão</th></tr></thead><tbody>{requests.filter((item) => item.status !== 'Pendente').map((item) => <tr key={item.id}><td>{item.protocol || item.id}</td><td>{item.name}</td><td>{item.status}</td></tr>)}</tbody></table></div></section>}
    {editor && <Modal title={editor.kind === 'request' ? 'Analisar solicitação de cadastro' : 'Gerenciar privilégios'} subtitle={`${editor.name} · ${editor.email}`} onClose={() => { if (!busy) setEditor(null); }}>
      <div className="privilege-editor">
        {editor.kind === 'request' && <><dl className="privilege-request-data"><div><dt>Identificação</dt><dd>{editor.identification}</dd></div><div><dt>Curso / setor</dt><dd>{editor.course}</dd></div><div><dt>Telefone</dt><dd>{editor.phone}</dd></div><div><dt>Categoria declarada</dt><dd>{editor.category}</dd></div></dl><label className="privilege-option"><input type="checkbox" disabled={busy || !!confirm} checked={draft.bindingConfirmed} onChange={(event) => update('bindingConfirmed', event.target.checked)} /><span>Conferi o vínculo institucional e a autorização para esta função.</span></label></>}
        <label className="field">Perfil autorizado<select disabled={busy || !!confirm} value={draft.profile} onChange={(event) => { const profile = event.target.value; setDraft((current) => ({ ...current, profile, permissions: current.permissions.filter((permission) => allowedProfilePermissions(profile).includes(permission)) })); }}>{profileOptions.map((profile) => <option key={profile}>{profile}</option>)}</select></label>
        <PermissionFields profile={draft.profile} values={draft.permissions} onChange={(values) => update('permissions', values)} disabled={busy || !!confirm} />
        <label className="field">Justificativa *<textarea required rows={3} disabled={busy || !!confirm} maxLength={600} value={draft.reason} onChange={(event) => update('reason', event.target.value)} placeholder="Informe a finalidade e o motivo da decisão." /></label>
        {editorError && <p className="form-error" role="alert">{editorError}</p>}
        {confirm ? <section className="access-confirmation"><strong>{({ revoke: 'Confirmar revogação de acesso?', reactivate: 'Confirmar reativação de acesso?', approve: 'Confirmar aprovação de cadastro?', reject: 'Confirmar recusa da solicitação?', save: 'Confirmar alteração de privilégios?' })[confirm]}</strong><p>{confirm === 'revoke' ? `As sessões da conta serão encerradas e ela perderá o acesso no modo de contas aprovadas.${currentUser?.demo ? ' O acesso aberto de demonstração continuará disponível para testes.' : ''}` : 'A decisão, a justificativa e as permissões serão registradas na Auditoria.'}</p><div className="form-actions"><button className="button outline" disabled={busy} onClick={() => setConfirm('')}>Voltar à revisão</button><button className="button primary" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Confirmar'}</button></div></section>
          : <div className="form-actions"><button className="button outline" onClick={() => setEditor(null)}>Cancelar</button>{editor.kind === 'request' ? <><button className="button outline" onClick={() => askConfirmation('reject')}>Recusar solicitação</button><button className="button primary" onClick={() => askConfirmation('approve')}>Aprovar cadastro</button></> : <><button className="button outline danger" disabled={editor.id === currentUser?.id} onClick={() => askConfirmation(editor.status === 'Revogado' ? 'reactivate' : 'revoke')}>{editor.status === 'Revogado' ? 'Reativar acesso' : 'Revogar acesso'}</button><button className="button primary" onClick={() => askConfirmation('save')}>Salvar privilégios</button></>}</div>}
      </div>
    </Modal>}
  </div>;
}

export function AuditPage() {
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const load = async (signal) => { const data = await api('/api/audit', { signal }); if (!signal?.aborted) { setEvents(data); setError(''); } };
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch((cause) => { if (!controller.signal.aborted) setError(cause.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const visible = useMemo(() => events.filter((item) => (!area || item.area === area) && `${item.user} ${item.action} ${item.resource} ${item.result}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))), [events, query, area]);
  return <div className="administration-workspace audit-workspace">
    <Heading title="Auditoria" subtitle="Histórico de ações e decisões registradas no sistema." />
    <div className="administration-toolbar"><HelpButton topic="auditoria">Ajuda sobre Auditoria</HelpButton><button className="button outline" onClick={() => load().catch((cause) => setError(cause.message))}><RefreshCw size={15} />Atualizar</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading && <p role="status">Carregando histórico…</p>}
    {selected ? <><section className="panel administration-panel"><h2>{selected.action}</h2><dl className="privilege-request-data"><div><dt>Responsável</dt><dd>{selected.user}</dd></div><div><dt>Data e hora</dt><dd>{eventMoment(selected.at)}</dd></div><div><dt>Área / recurso</dt><dd>{selected.area} / {selected.resource}</dd></div><div><dt>Resultado</dt><dd>{selected.result}</dd></div></dl>{selected.reason && <p>Justificativa: {selected.reason}</p>}{selected.changes?.length > 0 && <p>Campos alterados: {selected.changes.join(', ')}.</p>}<small>Os valores e documentos de registros restritos não são exibidos na Auditoria.</small></section><button className="button outline administration-back" onClick={() => setSelected(null)}><ArrowLeft size={15} />Voltar ao histórico</button></>
      : <section className="panel administration-panel"><h2>Histórico de eventos</h2><div className="administration-user-filters"><label className="field">Buscar evento<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Usuário, ação ou recurso" /></label><label className="field">Área<select value={area} onChange={(event) => setArea(event.target.value)}><option value="">Todas as áreas</option>{[...new Set(events.map((item) => item.area))].map((value) => <option key={value}>{value}</option>)}</select></label></div><div className="table-wrap"><table><thead><tr><th>Data e hora</th><th>Responsável</th><th>Ação / recurso</th><th>Resultado</th><th>Detalhe</th></tr></thead><tbody>{visible.map((item) => <tr key={item.id}><td>{eventMoment(item.at)}</td><td>{item.user}</td><td>{item.action}<small className="administration-cell-small">{item.id} · {item.area}</small></td><td>{item.result}</td><td><button className="button outline" onClick={() => setSelected(item)}>Ver evento</button></td></tr>)}</tbody></table></div>{!visible.length && !loading && <p className="administration-empty">Nenhum evento encontrado.</p>}</section>}
  </div>;
}
