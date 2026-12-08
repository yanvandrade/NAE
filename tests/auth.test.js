import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp, buildSeed } from '../server/index.js';

const credentials = { email: 'admin@uninassau.edu.br', password: 'Senha-inicial-NAE123!' };
const password = 'Senha-aprovada-NAE123!';
async function setup(t, { initialData, generated = false, previousCredentials, ...options } = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'nae-auth-test-'));
  const dataPath = path.join(directory, 'data.json');
  if (initialData) await fs.writeFile(dataPath, JSON.stringify(initialData));
  if (previousCredentials) await fs.writeFile(path.join(directory, 'admin-access.txt'), previousCredentials);
  const app = createApp({ dataPath, authMode: 'approved', adminEmail: credentials.email, ...(generated ? {} : { adminPassword: credentials.password }), ...options });
  const server = await new Promise((resolve) => { const listening = app.listen(0, '127.0.0.1', () => resolve(listening)); });
  t.after(async () => { await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }); await fs.rm(directory, { recursive: true, force: true }); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    return async (route, method = 'GET', body, extraHeaders = {}) => {
      const response = await fetch(`${origin}${route}`, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json', ...extraHeaders }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const setCookie = response.headers.get('set-cookie'); if (setCookie) cookie = setCookie.split(';')[0];
      const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer());
      return { status: response.status, data, headers: response.headers };
    };
  };
  const admin = client();
  if (!generated) assert.equal((await admin('/api/auth/login', 'POST', credentials)).status, 200);
  return { client, admin, dataPath, directory, origin };
}
const requestData = (email = 'equipe@uninassau.edu.br') => ({ category: 'Equipe NAE', name: 'Profissional Teste', email, phone: '(79) 99999-1234', identification: 'NAE-1234', course: 'NAE', password });
async function approve(admin, client, selected, email) {
  const created = await client('/api/access-requests', 'POST', requestData(email));
  assert.equal(created.status, 201);
  const result = await admin(`/api/admin/access-requests/${created.data.id}`, 'PATCH', { decision: 'approve', profile: 'Equipe NAE', permissions: selected, reason: 'Vínculo institucional conferido.', bindingConfirmed: true });
  assert.equal(result.status, 200);
  return result.data;
}

test('only an approved account can enter; institutional signup persists without passwords in responses', async (t) => {
  const { admin, client, dataPath } = await setup(t); const visitor = client();
  assert.equal((await visitor('/api/students')).status, 401);
  assert.deepEqual((await visitor('/api/session')).data, { user: null });
  assert.equal((await visitor('/api/auth/login', 'POST', { ...credentials, password: 'errada' })).status, 401);
  assert.equal((await visitor('/api/access-requests', 'POST', requestData('pessoa@gmail.com'))).status, 400);
  const created = await visitor('/api/access-requests', 'POST', requestData());
  assert.equal(created.status, 201); assert.equal(created.data.status, 'Pendente'); assert.equal(created.data.passwordHash, undefined); assert.equal(created.data.password, undefined);
  assert.equal((await visitor('/api/auth/login', 'POST', { email: requestData().email, password })).status, 401);
  assert.equal((await visitor('/api/access-requests', 'POST', requestData())).status, 409);
  const grant = { decision: 'approve', profile: 'Equipe NAE', permissions: ['students:read'], reason: 'Vínculo confirmado.' };
  assert.equal((await admin(`/api/admin/access-requests/${created.data.id}`, 'PATCH', grant)).status, 400);
  const approved = await admin(`/api/admin/access-requests/${created.data.id}`, 'PATCH', { ...grant, bindingConfirmed: true });
  assert.equal(approved.status, 200);
  const login = await visitor('/api/auth/login', 'POST', { email: requestData().email, password });
  assert.equal(login.status, 200); assert.equal(login.data.user.profile, 'Equipe NAE'); assert.equal(login.data.user.passwordHash, undefined);
  assert.match(login.headers.get('set-cookie'), /HttpOnly/); assert.match(login.headers.get('set-cookie'), /SameSite=Strict/);
  assert.equal((await visitor('/api/students')).status, 200);
  assert.equal((await visitor('/api/admin/users')).status, 403);
  assert.equal((await visitor('/api/students/s1/records')).status, 403);
  const stored = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  assert.match(stored.users[0].passwordHash, /^scrypt:/); assert.ok(!JSON.stringify(stored).includes(`"password":"${password}"`));
  assert.equal((await admin('/api/admin/access-requests')).data[0].passwordHash, undefined);
});

test('review and revocation invalidate active sessions immediately and retain real audit authorship', async (t) => {
  const { admin, client } = await setup(t); const worker = client();
  const approved = await approve(admin, worker, ['students:read', 'students:write']);
  assert.equal((await worker('/api/auth/login', 'POST', { email: requestData().email, password })).status, 200);
  const student = await worker('/api/students', 'POST', { name: 'Estudante novo', enrollment: '55555', course: 'Direito', shift: 'Noite' });
  assert.equal(student.status, 201);
  const audit = (await admin('/api/audit')).data;
  assert.equal(audit[0].user, 'Profissional Teste'); assert.equal(audit[0].userId, approved.userId); assert.equal(audit[0].userEmail, requestData().email);
  const reviewed = await admin(`/api/admin/users/${approved.userId}`, 'PATCH', { permissions: ['students:read'], reason: 'Retirada de permissão de edição.' });
  assert.equal(reviewed.status, 200); assert.equal((await worker('/api/students')).status, 401);
  assert.equal((await worker('/api/auth/login', 'POST', { email: requestData().email, password })).status, 200);
  assert.equal((await worker('/api/students', 'POST', {})).status, 403);
  assert.equal((await admin(`/api/admin/users/${approved.userId}`, 'PATCH', { status: 'Revogado', reason: 'Encerramento do vínculo.' })).status, 200);
  assert.equal((await worker('/api/session')).data.user, null);
  assert.equal((await worker('/api/students')).status, 401);
  assert.equal((await worker('/api/auth/login', 'POST', { email: requestData().email, password })).status, 401);
});

test('restricted attachments persist as private bytes and require read, write and attachment grants', async (t) => {
  const { admin, client, directory } = await setup(t); const reader = client();
  const grant = await approve(admin, reader, ['records:read', 'records:write']);
  await reader('/api/auth/login', 'POST', { email: requestData().email, password });
  const bytes = Buffer.from('%PDF-1.4\nDocumento de teste\n%%EOF');
  const body = { name: 'documento.pdf', mimeType: 'application/pdf', data: bytes.toString('base64') };
  assert.equal((await reader('/api/records/rec1/attachment', 'POST', body)).status, 403);
  assert.equal((await reader('/api/records/rec1/attachment')).status, 403);
  const uploaded = await admin('/api/records/rec1/attachment', 'POST', body);
  assert.equal(uploaded.status, 201); assert.equal(uploaded.data.attachment.size, bytes.length); assert.equal(uploaded.data.attachmentStorageKey, undefined);
  const list = await admin('/api/students/s1/records'); assert.equal(list.data[0].attachment.name, 'documento.pdf'); assert.equal(list.data[0].attachmentStorageKey, undefined);
  const downloaded = await admin('/api/records/rec1/attachment'); assert.equal(downloaded.status, 200); assert.deepEqual(downloaded.data, bytes); assert.match(downloaded.headers.get('content-disposition'), /attachment/);
  assert.equal((await fs.readdir(path.join(directory, 'restricted-attachments'))).length, 1);
  assert.equal((await admin('/api/records/rec1/attachment', 'POST', { ...body, mimeType: 'image/png' })).status, 400);
  assert.equal((await admin('/api/records/rec1/attachment', 'POST', { ...body, name: '../documento.pdf' })).status, 400);
  assert.equal((await admin('/api/records/rec1/attachment', 'POST', { ...body, data: Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64') })).status, 400);
  assert.equal((await admin(`/api/admin/users/${grant.userId}`, 'PATCH', { permissions: ['records:read', 'records:write', 'records:attachments'], reason: 'Concessão específica para anexos.' })).status, 200);
  await reader('/api/auth/login', 'POST', { email: requestData().email, password });
  assert.equal((await reader('/api/records/rec1/attachment')).status, 200);
  assert.equal((await admin('/api/records/rec1/attachment', 'DELETE')).status, 200);
  assert.equal((await admin('/api/records/rec1/attachment')).status, 404);
  assert.equal((await fs.readdir(path.join(directory, 'restricted-attachments'))).length, 0);
});

test('clinical content remains outside student lists and dashboard; legacy data and academic selections stay consistent', async (t) => {
  const initialData = buildSeed('2026-12-07'); initialData.meta.seedVersion = 1; initialData.custom = 'preservar';
  initialData.students[0].course = 'Curso legado'; initialData.students[0].shift = 'Turno legado'; initialData.students[0].diagnosis = 'Conteúdo clínico privado';
  initialData.appointments[0].note = 'Síntese privada';
  const { admin, dataPath } = await setup(t, { initialData });
  const students = (await admin('/api/students')).data; assert.equal(students[0].hasRestrictedRecords, true); assert.equal(students[0].diagnosis, undefined);
  const dashboard = await admin('/api/dashboard?date=2026-12-07'); assert.equal(dashboard.data.appointments[0].note, undefined); assert.equal(dashboard.data.appointments[0].history, undefined);
  assert.equal((await admin('/api/students/s1', 'PATCH', { phone: '79000000000' })).status, 200);
  assert.equal((await admin('/api/students/s1', 'PATCH', { course: 'Curso inventado' })).status, 400);
  assert.equal((await admin('/api/students/s1', 'PATCH', { course: 'Direito', shift: 'Noite' })).status, 200);
  assert.equal((await admin('/api/students/s1', 'PATCH', { shift: 'Integral' })).status, 400);
  const db = JSON.parse(await fs.readFile(dataPath, 'utf8')); assert.equal(db.custom, 'preservar'); assert.equal(db.meta.seedVersion, 1); assert.equal(db.students[0].diagnosis, 'Conteúdo clínico privado');
  assert.equal((await admin('/api/reset', 'POST', {})).status, 404);
});

test('bootstrap credentials are generated privately; logout and cross-origin mutation protection work', async (t) => {
  const { client, directory } = await setup(t, { generated: true }); const user = client();
  const contents = await fs.readFile(path.join(directory, 'admin-access.txt'), 'utf8'); const generated = contents.match(/Senha: (.+)/)[1];
  assert.ok(generated.length >= 24);
  assert.equal((await user('/api/auth/login', 'POST', { email: credentials.email, password: generated })).status, 200);
  assert.equal((await user('/api/auth/logout', 'POST', {}, { Origin: 'https://outro-site.example' })).status, 403);
  assert.equal((await user('/api/auth/logout', 'POST', {})).status, 200);
  assert.equal((await user('/api/students')).status, 401);
});

test('rejection never creates access and profile categories cannot receive administrative or clinical privileges', async (t) => {
  const { admin, client } = await setup(t); const visitor = client();
  const request = await visitor('/api/access-requests', 'POST', { ...requestData(), category: 'Aluno', identification: '202410238', course: 'Psicologia' });
  assert.equal(request.status, 201);
  const grant = { decision: 'approve', profile: 'Aluno', permissions: ['users:manage'], bindingConfirmed: true, reason: 'Conferência realizada.' };
  assert.equal((await admin(`/api/admin/access-requests/${request.data.id}`, 'PATCH', grant)).status, 400);
  assert.equal((await admin(`/api/admin/access-requests/${request.data.id}`, 'PATCH', { ...grant, permissions: ['records:read'] })).status, 400);
  const rejected = await admin(`/api/admin/access-requests/${request.data.id}`, 'PATCH', { decision: 'reject', reason: 'Vínculo não confirmado.' });
  assert.equal(rejected.status, 200); assert.equal(rejected.data.status, 'Recusada');
  assert.equal((await visitor('/api/auth/login', 'POST', { email: requestData().email, password })).status, 401);
  assert.equal((await admin(`/api/admin/access-requests/${request.data.id}`, 'PATCH', grant)).status, 409);
  const administrator = (await admin('/api/admin/users')).data[0];
  assert.equal((await admin(`/api/admin/users/${administrator.id}`, 'PATCH', { status: 'Revogado', reason: 'Tentativa de revogar o último administrador.' })).status, 409);
});

test('bootstrap preserves a pre-existing credential file when initializing access for an existing database', async (t) => {
  const previousCredentials = 'Credenciais antigas a preservar sem alterações';
  const initialData = buildSeed('2026-12-07'); initialData.custom = 'cadastros preservados';
  const { directory, client, dataPath } = await setup(t, { initialData, generated: true, previousCredentials });
  const previous = (await fs.readdir(directory)).filter((name) => /^admin-access-previous-.*\.txt$/.test(name));
  assert.equal(previous.length, 1); assert.equal(await fs.readFile(path.join(directory, previous[0]), 'utf8'), previousCredentials);
  const contents = await fs.readFile(path.join(directory, 'admin-access.txt'), 'utf8'); const generated = contents.match(/Senha: (.+)/)[1];
  assert.equal((await client()('/api/auth/login', 'POST', { email: credentials.email, password: generated })).status, 200);
  assert.equal(JSON.parse(await fs.readFile(dataPath, 'utf8')).custom, initialData.custom);
});

test('external profiles see only active publications for their audience and never publication history', async (t) => {
  const { admin, client } = await setup(t, { now: () => new Date('2026-12-08T15:00:00Z') });
  const publication = { description: 'Descrição do evento', category: 'Atividade', status: 'Publicado', audience: 'Somente alunos', publishStart: '2026-12-08T08:00', publishEnd: '2026-12-08T18:00' };
  const studentOnly = await admin('/api/informatives', 'POST', { ...publication, title: 'Publicação para alunos' });
  const both = await admin('/api/informatives', 'POST', { ...publication, title: 'Publicação para alunos e professores', audience: 'Alunos e professores' });
  assert.equal(studentOnly.status, 201); assert.equal(both.status, 201);
  for (const changes of [{ title: 'Rascunho', status: 'Rascunho' }, { title: 'Retirado', status: 'Retirado' }, { title: 'Antes da janela', publishStart: '2026-12-09T08:00', publishEnd: '2026-12-09T18:00' }, { title: 'Janela encerrada', publishEnd: '2026-12-08T10:00' }]) assert.equal((await admin('/api/informatives', 'POST', { ...publication, ...changes })).status, 201);
  for (const [index, profile] of ['Aluno', 'Professor', 'Coordenador'].entries()) {
    const user = client(); const email = `perfil${index}@uninassau.edu.br`;
    const request = await user('/api/access-requests', 'POST', { ...requestData(email), category: profile, identification: '202410238' });
    assert.equal((await admin(`/api/admin/access-requests/${request.data.id}`, 'PATCH', { decision: 'approve', profile, permissions: ['informatives:read'], bindingConfirmed: true, reason: 'Acesso ao público autorizado.' })).status, 200);
    assert.equal((await user('/api/auth/login', 'POST', { email, password })).status, 200);
    const result = await user('/api/informatives');
    assert.equal(result.status, 200);
    assert.deepEqual(result.data.map((item) => item.title).sort(), (profile === 'Aluno' ? ['Publicação para alunos', 'Publicação para alunos e professores'] : profile === 'Professor' ? ['Publicação para alunos e professores'] : []).sort());
    assert.ok(result.data.every((item) => item.history === undefined && item.createdAt === undefined));
    assert.equal((await user(`/api/informatives/${studentOnly.data.id}/history`)).status, 403);
  }
  assert.equal((await admin(`/api/informatives/${studentOnly.data.id}/history`)).status, 200);
});

test('demonstration accepts an arbitrary email and short password without creating approved users or storing passwords', async (t) => {
  const initialData = buildSeed('2026-12-07'); initialData.preserved = 'dados existentes';
  const { client, dataPath, directory, origin } = await setup(t, { authMode: 'demo', initialData });
  assert.equal((await client()('/api/auth/config')).data.mode, 'demo');
  const visitor = client();
  assert.equal((await visitor('/api/auth/login', 'POST', { email: 'invalido', password: '123' })).status, 400);
  assert.equal((await visitor('/api/auth/login', 'POST', { email: 'qualquer@gmail.com', password: '' })).status, 400);
  const login = await visitor('/api/auth/login', 'POST', { email: 'qualquer@gmail.com', password: '123' });
  assert.equal(login.status, 200); assert.equal(login.data.user.demo, true); assert.equal(login.data.user.profile, 'Demonstração'); assert.match(login.data.user.id, /^demo-/);
  assert.equal(login.data.user.email, 'qualquer@gmail.com'); assert.ok(login.data.user.permissions.includes('users:manage'));
  assert.equal((await visitor('/api/session')).data.user.id, login.data.user.id);
  assert.equal((await visitor('/api/students')).status, 200);
  const db = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  assert.equal(db.users.length, 0); assert.equal(db.meta.authInitialized, undefined); assert.equal(db.preserved, initialData.preserved);
  assert.ok(db.sessions.every((item) => item.demo === true && !Object.hasOwn(item, 'password') && !Object.hasOwn(item, 'passwordHash')));
  assert.deepEqual(db.students, initialData.students);
  assert.ok(!(await fs.readdir(directory)).includes('admin-access.txt'));
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const reloaded = await fetch(`${origin}/api/session`, { headers: { Cookie: cookie } });
  assert.equal((await reloaded.json()).user.id, login.data.user.id);
  assert.equal((await visitor('/api/auth/logout', 'POST', {})).status, 200);
  assert.equal((await visitor('/api/session')).data.user, null); assert.equal((await visitor('/api/students')).status, 401);
  assert.ok(cookie.startsWith('nae_session='));
});

test('approved mode never accepts a previous demonstration session', async (t) => {
  const { client, dataPath } = await setup(t, { authMode: 'demo' }); const visitor = client();
  const login = await visitor('/api/auth/login', 'POST', { email: 'teste@example.org', password: '123' });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const approvedApp = createApp({ dataPath, authMode: 'approved', adminEmail: credentials.email, adminPassword: credentials.password });
  const server = await new Promise((resolve) => { const listening = approvedApp.listen(0, '127.0.0.1', () => resolve(listening)); });
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const session = await fetch(`${origin}/api/session`, { headers: { Cookie: cookie } });
  assert.equal(session.status, 200); assert.deepEqual(await session.json(), { user: null });
  assert.equal((await fetch(`${origin}/api/students`, { headers: { Cookie: cookie } })).status, 401);
  assert.equal((await fetch(`${origin}/api/auth/config`)).status, 200);
});
