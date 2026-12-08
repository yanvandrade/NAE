import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const permissions = ['students:read', 'students:write', 'appointments:read', 'appointments:write', 'referrals:read', 'referrals:write', 'records:read', 'records:write', 'records:attachments', 'informatives:read', 'informatives:write', 'reports:read', 'users:manage', 'audit:read'];
export const profiles = ['Aluno', 'Professor', 'Equipe NAE', 'Coordenador', 'Aprovador', 'Administrador', 'Auditor'];
const cookieName = 'nae_session';
const tokenHash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const cleanEmail = (value) => typeof value === 'string' ? value.trim().toLowerCase() : '';
const publicUser = ({ id, name, email, profile, permissions, status, identification, course, category, createdAt, demo }) => ({ id, name, email, profile, permissions, status, identification, course, category, createdAt, ...(demo ? { demo: true } : {}) });
export function passwordHash(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt:${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}
function passwordMatches(password, stored) {
  if (typeof password !== 'string' || password.length > 200 || typeof stored !== 'string') return false;
  const [type, salt, expected] = stored.split(':');
  if (type !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/.test(expected || '')) return false;
  return crypto.timingSafeEqual(crypto.scryptSync(password, salt, 64), Buffer.from(expected, 'hex'));
}
const strongPassword = (value) => typeof value === 'string' && value.length >= 12 && value.length <= 200 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
const text = (value, max, required = false) => typeof value === 'string' && value.trim().length <= max && (!required || value.trim().length > 0);
function profileAllows(profile, selected) {
  if (profile === 'Aluno') return selected.every((permission) => ['students:read', 'informatives:read'].includes(permission));
  if (['Professor', 'Coordenador'].includes(profile)) return selected.every((permission) => ['referrals:read', 'informatives:read'].includes(permission));
  return true;
}

export function registerAuth(app, { readDb, writeDb, audit, id, now, dataPath, authMode = process.env.NAE_AUTH_MODE || 'demo', adminEmail = process.env.NAE_ADMIN_EMAIL, adminPassword = process.env.NAE_ADMIN_PASSWORD, adminAccessPath = path.join(path.dirname(dataPath), 'admin-access.txt'), institutionalDomains = process.env.NAE_INSTITUTIONAL_DOMAINS || 'uninassau.edu.br,sereducacional.com', setActor = () => {} }) {
  if (!['demo', 'approved'].includes(authMode)) throw new Error('NAE_AUTH_MODE deve ser demo ou approved.');
  const domains = (Array.isArray(institutionalDomains) ? institutionalDomains : institutionalDomains.split(',')).map((value) => value.trim().toLowerCase()).filter(Boolean);
  const institutionalEmail = (value) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && domains.includes(value.split('@')[1]);
  const stamp = () => now().toISOString();
  function ensureAuth(db) {
    db.users ||= []; db.accessRequests ||= []; db.sessions ||= [];
    if (!db.meta?.authInitialized && !db.users.length) {
      const email = cleanEmail(adminEmail || `admin@${domains[0]}`);
      const password = adminPassword || `NAE!${crypto.randomBytes(24).toString('base64url')}9a`;
      if (!institutionalEmail(email)) throw new Error('NAE_ADMIN_EMAIL deve usar um domínio institucional configurado.');
      if (!strongPassword(password)) throw new Error('NAE_ADMIN_PASSWORD deve ter 12 a 200 caracteres, maiúscula, minúscula, número e símbolo.');
      db.users.push({ id: id('user'), name: 'Administrador NAE', email, passwordHash: passwordHash(password), profile: 'Administrador', permissions: [...permissions], status: 'Ativo', createdAt: stamp(), approvedAt: stamp() });
      if (!adminPassword) {
        fs.mkdirSync(path.dirname(adminAccessPath), { recursive: true });
        if (fs.existsSync(adminAccessPath)) {
          const previousPath = path.join(path.dirname(adminAccessPath), `${path.basename(adminAccessPath, path.extname(adminAccessPath))}-previous-${stamp().replace(/[:.]/g, '-')}-${crypto.randomBytes(4).toString('hex')}${path.extname(adminAccessPath)}`);
          fs.renameSync(adminAccessPath, previousPath);
          console.info(`Credenciais iniciais anteriores preservadas em ${previousPath}`);
        }
        fs.writeFileSync(adminAccessPath, `Acesso inicial local do NAE\nE-mail: ${email}\nSenha: ${password}\nGuarde estas credenciais em local seguro.\n`, { mode: 0o600, flag: 'wx' });
        console.info(`Credenciais iniciais do NAE disponíveis em ${adminAccessPath}`);
      }
    }
    db.meta = { ...db.meta, authInitialized: true };
    writeDb(db);
    return db;
  }
  const authDb = () => {
    const db = readDb();
    if (authMode === 'demo') { db.users ||= []; db.accessRequests ||= []; db.sessions ||= []; return db; }
    return db.meta?.authInitialized && Array.isArray(db.users) && Array.isArray(db.sessions) && Array.isArray(db.accessRequests) ? db : ensureAuth(db);
  };
  const demoUser = (session) => ({ id: session.demoUser.id, name: 'Usuário de demonstração', email: session.demoUser.email, profile: 'Demonstração', permissions: [...permissions], status: 'Demonstração', demo: true });
  function clearCookie(req, res) { res.clearCookie(cookieName, { httpOnly: true, sameSite: 'strict', secure: req.secure || process.env.NAE_COOKIE_SECURE === 'true', path: '/' }); }
  const cookieToken = (req) => {
    const value = String(req.headers.cookie || '').split(';').map((item) => item.trim()).find((item) => item.startsWith(`${cookieName}=`));
    return value ? value.slice(cookieName.length + 1) : '';
  };
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['POST', 'PATCH', 'DELETE', 'PUT'].includes(req.method)) {
      const origin = req.headers.origin;
      if (origin) { try { if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Origem da solicitação não autorizada.' }); } catch { return res.status(403).json({ error: 'Origem inválida.' }); } }
    }
    const token = cookieToken(req);
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      const db = authDb();
      const session = db.sessions.find((item) => item.tokenHash === tokenHash(token) && item.expiresAt > stamp());
      const user = authMode === 'demo' ? (session?.demo === true && session.demoUser ? demoUser(session) : null) : (session && !session.demo && db.users.find((item) => item.id === session.userId && item.status === 'Ativo'));
      if (user) { req.user = publicUser(user); req.sessionHash = session.tokenHash; setActor(req.user); }
      else if (req.path !== '/auth/login') clearCookie(req, res);
    }
    next();
  });
  app.get('/api/session', (req, res) => res.json({ user: req.user || null }));
  app.get('/api/auth/config', (_req, res) => res.json({ mode: authMode, institutionalDomains: domains }));
  const loginAttempts = new Map();
  app.post('/api/auth/login', (req, res) => {
    const email = cleanEmail(req.body.email);
    if (authMode === 'demo') {
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof req.body.password !== 'string' || !req.body.password.trim()) return res.status(400).json({ error: 'Informe um e-mail válido e uma senha para entrar na demonstração.' });
      const db = authDb(); const token = crypto.randomBytes(32).toString('hex');
      const session = { tokenHash: tokenHash(token), demo: true, demoUser: { id: `demo-${crypto.randomBytes(12).toString('hex')}`, email }, createdAt: stamp(), expiresAt: new Date(now().getTime() + 8 * 60 * 60 * 1000).toISOString() };
      db.sessions = db.sessions.filter((item) => item.expiresAt > stamp() && item.tokenHash !== req.sessionHash); db.sessions.push(session);
      req.user = demoUser(session); setActor(req.user);
      audit(db, { type: 'Acesso', action: 'Entrou no modo de demonstração', resource: req.user.id, area: 'Acesso' }); writeDb(db);
      res.cookie(cookieName, token, { httpOnly: true, sameSite: 'strict', secure: req.secure || process.env.NAE_COOKIE_SECURE === 'true', maxAge: 8 * 60 * 60 * 1000, path: '/' });
      return res.json({ user: req.user });
    }
    const key = `${req.ip}:${email}`; const current = now().getTime();
    const attempts = (loginAttempts.get(key) || []).filter((at) => current - at < 15 * 60 * 1000);
    if (attempts.length >= 10) return res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' });
    const db = authDb();
    const user = db.users.find((item) => item.email === email && item.status === 'Ativo');
    if (!user || !passwordMatches(req.body.password, user.passwordHash)) {
      attempts.push(current); loginAttempts.set(key, attempts);
      setActor({ name: 'Conta não autenticada', email: email.slice(0, 254) });
      audit(db, { type: 'Acesso', action: 'Tentativa de entrada recusada', resource: 'Autenticação', area: 'Acesso', result: 'Recusado' }); writeDb(db);
      return res.status(401).json({ error: 'E-mail, senha ou autorização de acesso inválidos.' });
    }
    loginAttempts.delete(key);
    const token = crypto.randomBytes(32).toString('hex');
    db.sessions = db.sessions.filter((item) => item.expiresAt > stamp() && item.tokenHash !== req.sessionHash);
    db.sessions.push({ tokenHash: tokenHash(token), userId: user.id, createdAt: stamp(), expiresAt: new Date(current + 8 * 60 * 60 * 1000).toISOString() });
    req.user = publicUser(user); setActor(req.user);
    audit(db, { type: 'Acesso', action: 'Entrou no sistema', resource: user.id, area: 'Acesso' }); writeDb(db);
    res.cookie(cookieName, token, { httpOnly: true, sameSite: 'strict', secure: req.secure || process.env.NAE_COOKIE_SECURE === 'true', maxAge: 8 * 60 * 60 * 1000, path: '/' });
    res.json({ user: req.user });
  });
  app.post('/api/auth/logout', (req, res) => {
    if (req.user) { const db = authDb(); db.sessions = db.sessions.filter((item) => item.tokenHash !== req.sessionHash); audit(db, { type: 'Acesso', action: 'Encerrou a sessão', resource: req.user.id, area: 'Acesso' }); writeDb(db); }
    clearCookie(req, res); res.json({ ok: true });
  });
  app.post('/api/access-requests', (req, res) => {
    const { category, name, phone, identification, course, password } = req.body;
    const email = cleanEmail(req.body.email);
    if (!['Aluno', 'Professor', 'Equipe NAE', 'Coordenador'].includes(category) || !text(name, 100, true) || !text(phone, 25, true) || !/^\d{10,11}$/.test(phone.replace(/\D/g, '')) || !text(identification, 60, true) || !text(course, 120, true) || (category === 'Aluno' && !/^\d+$/.test(identification.trim()))) return res.status(400).json({ error: 'Confira nome, categoria, telefone com DDD, identificação e curso / setor.' });
    if (!institutionalEmail(email)) return res.status(400).json({ error: `Use um e-mail institucional: ${domains.join(', ')}.` });
    if (!strongPassword(password)) return res.status(400).json({ error: 'Use uma senha de 12 a 200 caracteres com maiúscula, minúscula, número e símbolo.' });
    const db = authDb();
    if (db.users.some((item) => item.email === email) || db.accessRequests.some((item) => item.email === email && item.status === 'Pendente')) return res.status(409).json({ error: 'Já existe uma conta ou solicitação pendente para este e-mail.' });
    const request = { id: id('request'), protocol: `SOL-${crypto.randomBytes(5).toString('hex').toUpperCase()}`, category, name: name.trim(), email, phone: phone.trim(), identification: identification.trim(), course: course.trim(), passwordHash: passwordHash(password), status: 'Pendente', createdAt: stamp() };
    db.accessRequests.unshift(request);
    setActor({ id: request.id, name: request.name, email: request.email });
    audit(db, { type: 'Criação', action: 'Solicitou cadastro; acesso aguardando aprovação', resource: request.protocol, area: 'Administração' }); writeDb(db);
    const { passwordHash: omitted, ...safe } = request; res.status(201).json(safe);
  });
  app.use('/api', (req, res, next) => {
    if (req.path === '/health') return next();
    if (!req.user) return res.status(401).json({ error: 'Entre com uma conta aprovada para continuar.' });
    next();
  });
  function requirePermission(permission) { return (req, res, next) => {
    if (!req.user?.permissions?.includes(permission)) {
      const db = authDb(); audit(db, { type: 'Acesso', action: 'Tentativa de acesso sem permissão', resource: req.path.startsWith('/records') || req.path.endsWith('/records') ? 'Recurso restrito' : req.path, area: permission.startsWith('records:') ? 'Registros restritos' : 'Acesso', result: 'Recusado' }); writeDb(db);
      return res.status(403).json({ error: 'Você não tem autorização para esta ação.' });
    }
    next();
  }; }
  app.get('/api/admin/config', requirePermission('users:manage'), (_req, res) => res.json({ profiles, permissions, institutionalDomains: domains }));
  app.get('/api/admin/users', requirePermission('users:manage'), (_req, res) => res.json(authDb().users.map(publicUser)));
  app.get('/api/admin/access-requests', requirePermission('users:manage'), (_req, res) => res.json(authDb().accessRequests.map(({ passwordHash: omitted, ...request }) => request)));
  function validateGrant(body) {
    if (!profiles.includes(body.profile) || !Array.isArray(body.permissions) || body.permissions.some((value) => !permissions.includes(value)) || !profileAllows(body.profile, body.permissions)) return 'Confira o perfil e as permissões permitidas para ele.';
    if (!text(body.reason, 600, true)) return 'Informe a justificativa da decisão.';
    return '';
  }
  app.patch('/api/admin/access-requests/:id', requirePermission('users:manage'), (req, res) => {
    const db = authDb(); const request = db.accessRequests.find((item) => item.id === req.params.id);
    if (!request) return res.status(404).json({ error: 'Solicitação não encontrada.' });
    if (request.status !== 'Pendente') return res.status(409).json({ error: 'Esta solicitação já foi analisada.' });
    if (!['approve', 'reject'].includes(req.body.decision) || !text(req.body.reason, 600, true)) return res.status(400).json({ error: 'Informe decisão e justificativa válidas.' });
    if (req.body.decision === 'approve') {
      if (req.body.bindingConfirmed !== true) return res.status(400).json({ error: 'Confirme a conferência do vínculo institucional antes de aprovar.' });
      const error = validateGrant(req.body); if (error) return res.status(400).json({ error });
      if (db.users.some((item) => item.email === request.email)) return res.status(409).json({ error: 'Este e-mail já possui conta.' });
      const user = { id: id('user'), name: request.name, email: request.email, passwordHash: request.passwordHash, category: request.category, identification: request.identification, course: request.course, profile: req.body.profile, permissions: [...new Set(req.body.permissions)], status: 'Ativo', createdAt: stamp(), approvedAt: stamp(), approvedBy: req.user.id };
      db.users.push(user); request.userId = user.id; request.profile = user.profile; request.permissions = user.permissions;
    }
    request.status = req.body.decision === 'approve' ? 'Aprovada' : 'Recusada'; request.reason = req.body.reason.trim(); request.reviewedAt = stamp(); request.reviewedBy = req.user.name; request.reviewedById = req.user.id;
    delete request.passwordHash;
    audit(db, { type: 'Alteração', action: `${request.status === 'Aprovada' ? 'Aprovou' : 'Recusou'} solicitação de cadastro`, resource: request.protocol, area: 'Administração', changes: ['Decisão', 'Perfil e permissões', `Motivo: ${request.reason}`] }); writeDb(db); res.json(request);
  });
  app.patch('/api/admin/users/:id', requirePermission('users:manage'), (req, res) => {
    const db = authDb(); const user = db.users.find((item) => item.id === req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
    const proposed = { ...user, ...Object.fromEntries(['profile', 'permissions', 'status'].filter((key) => Object.hasOwn(req.body, key)).map((key) => [key, req.body[key]])), reason: req.body.reason };
    const error = validateGrant(proposed); if (error) return res.status(400).json({ error });
    if (!['Ativo', 'Revogado'].includes(proposed.status)) return res.status(400).json({ error: 'Status da conta inválido.' });
    if (user.status === 'Ativo' && user.permissions.includes('users:manage') && (proposed.status !== 'Ativo' || !proposed.permissions.includes('users:manage')) && !db.users.some((item) => item.id !== user.id && item.status === 'Ativo' && item.permissions.includes('users:manage'))) return res.status(409).json({ error: 'Mantenha ao menos um administrador ativo.' });
    const changes = ['profile', 'permissions', 'status'].filter((key) => JSON.stringify(user[key]) !== JSON.stringify(proposed[key]));
    Object.assign(user, { profile: proposed.profile, permissions: [...new Set(proposed.permissions)], status: proposed.status, updatedAt: stamp(), updatedBy: req.user.id });
    // Qualquer revisão de privilégios encerra as sessões anteriores imediatamente.
    db.sessions = db.sessions.filter((item) => item.userId !== user.id);
    audit(db, { type: 'Alteração', action: user.status === 'Revogado' ? 'Revogou o acesso de usuário' : 'Revisou privilégios de usuário', resource: user.id, area: 'Administração', changes: [...changes, `Motivo: ${proposed.reason.trim()}`] }); writeDb(db); res.json(publicUser(user));
  });
  if (authMode === 'approved') authDb();
  return { requirePermission };
}
