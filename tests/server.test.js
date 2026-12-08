import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { brazilDate, createApp } from '../server/index.js';

async function startServer(t, options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'nae-server-test-'));
  const dataPath = options.dataPath || path.join(directory, 'data.json');
  const app = createApp({ dataPath, authMode: 'approved', now: () => new Date('2026-11-13T01:30:00Z'), adminEmail: 'admin@uninassau.edu.br', adminPassword: 'Teste-NAE-seguro123!', ...options });
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
    assert.ok(path.resolve(directory).startsWith(path.join(os.tmpdir(), 'nae-server-test-')));
    await fs.rm(directory, { recursive: true, force: true });
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const request = async (url, method = 'GET', body) => {
    const response = await fetch(`${origin}${url}`, {
      method,
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, data: await response.json() };
  };
  assert.equal((await request('/api/auth/login', 'POST', { email: 'admin@uninassau.edu.br', password: 'Teste-NAE-seguro123!' })).status, 200);
  return { request, origin, dataPath, directory };
}

const appointment = { studentId: 's1', date: '2030-01-02', time: '09:00', duration: '40', kind: 'Organização dos estudos' };

test('Brazil dates remain on the local day across the UTC midnight boundary', () => {
  assert.equal(brazilDate(new Date('2026-11-13T01:30:00Z')), '2026-11-12');
  assert.equal(brazilDate(new Date('2026-11-13T03:00:00Z')), '2026-11-13');
});

test('dashboard respects the requested agenda date without changing demonstration data', async (t) => {
  const { request, dataPath } = await startServer(t);
  // Seed is anchored on the server's local day (2026-11-12 for this test clock).
  const result = await request('/api/dashboard');
  assert.equal(result.status, 200);
  assert.equal(result.data.date, '2026-11-12');
  assert.equal(result.data.today, 6);
  assert.equal(result.data.accompanied, 6);
  assert.equal(result.data.pending, 0);
  assert.deepEqual(result.data.appointments.map((item) => item.time), ['09:00', '09:40', '10:20', '11:00', '14:00', '14:40']);
  assert.equal((await request('/api/dashboard?date=2026-11-13')).data.today, 0);
  assert.equal((JSON.parse(await fs.readFile(dataPath, 'utf8'))).appointments[0].kind, 'Organização dos estudos');
});

test('student creation persists and survives a fresh app instance', async (t) => {
  const { request, dataPath } = await startServer(t);
  const body = { name: '  Estudante Teste  ', enrollment: '99887766', course: '  Direito  ', period: ' 3º período ', email: ' teste@exemplo.edu.br ' };
  const created = await request('/api/students', 'POST', body);
  assert.equal(created.status, 201);
  assert.equal(created.data.name, 'Estudante Teste');
  assert.equal(created.data.course, 'Direito');
  assert.equal(created.data.period, '3º período');
  assert.equal(created.data.createdAt, '2026-11-12');
  assert.equal((await request('/api/students', 'POST', body)).status, 409);
  const fresh = await startServer(t, { dataPath });
  const found = (await fresh.request('/api/students?q=99887766')).data;
  assert.equal(found.length, 1);
  assert.equal(found[0].id, created.data.id);
});

test('malformed or incorrectly typed form fields return JSON errors and leave data intact', async (t) => {
  const { request, origin } = await startServer(t);
  const invalidStudents = [
    [], { name: 4, enrollment: '123', course: 'Direito', period: '1º período' },
    { name: 'Teste', enrollment: 123, course: 'Direito', period: '1º período' },
    { name: 'Teste', enrollment: '123', course: 'Direito', period: '1º período', email: null },
    { name: 'Teste', enrollment: '123', course: 'Direito', period: '1º período', email: 'invalid' },
  ];
  for (const body of invalidStudents) {
    const result = await request('/api/students', 'POST', body);
    assert.equal(result.status, 400);
    assert.equal(typeof result.data.error, 'string');
  }
  const malformed = await fetch(`${origin}/api/students`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
  assert.equal(typeof (await malformed.json()).error, 'string');
  assert.equal((await request('/api/students')).data.length, 6);
});

test('student registration accepts an undefined period and normalizes legacy placeholders to blank', async (t) => {
  const { request, dataPath } = await startServer(t);
  const student = { name: 'Teste', enrollment: '123456', course: 'Direito' };
  for (const period of [null, 4, {}, [], 'x'.repeat(101)]) {
    const result = await request('/api/students', 'POST', { ...student, period });
    assert.equal(result.status, 400, JSON.stringify({ period }));
    assert.match(result.data.error, /período/);
  }
  assert.equal((await request('/api/students')).data.length, 6);
  const undefinedPeriods = [undefined, '', '   ', 'Não informado', ' NÃO INFORMADA ', 'A informar', 'não definido', 'Sem período', 'Ainda sem período definido', '-', '—'];
  for (const [index, period] of undefinedPeriods.entries()) {
    const result = await request('/api/students', 'POST', { ...student, enrollment: `9900${index}`, period });
    assert.equal(result.status, 201, JSON.stringify({ period }));
    assert.equal(result.data.period, '');
  }
  const fresh = await startServer(t, { dataPath });
  assert.equal((await fresh.request('/api/students?q=99000')).data[0].period, '');
  const result = await request('/api/students', 'POST', { ...student, period: ' 12º período ' });
  assert.equal(result.status, 201);
  assert.equal(result.data.period, '12º período');
});

test('a legacy student can be edited without a period and later have the period filled or cleared', async (t) => {
  const { request, dataPath } = await startServer(t);
  await request('/api/students');
  const db = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  delete db.students[0].period;
  db.students[0].extraLegacyField = 'Preservar';
  db.appointments[0].period = '';
  await fs.writeFile(dataPath, JSON.stringify(db));
  const before = db.students[0];
  const contactEdit = await request('/api/students/s1', 'PATCH', { email: 'novo@exemplo.edu.br' });
  assert.equal(contactEdit.status, 200);
  assert.equal(contactEdit.data.period, '');
  const result = await request('/api/students/s1', 'PATCH', { period: ' 5º período ', id: 'substituir', status: 'Outro status', createdAt: '2030-01-01' });
  assert.equal(result.status, 200);
  const { extraLegacyField, ...publicBefore } = before;
  assert.deepEqual(result.data, { ...publicBefore, email: 'novo@exemplo.edu.br', period: '5º período', hasRestrictedRecords: true });
  assert.equal(JSON.parse(await fs.readFile(dataPath, 'utf8')).students[0].extraLegacyField, 'Preservar');
  assert.equal((await request('/api/appointments')).data.find((item) => item.studentId === 's1').period, '5º período');
  const fresh = await startServer(t, { dataPath });
  const persisted = (await fresh.request('/api/students?q=202410238')).data[0];
  assert.deepEqual(persisted, result.data);
  for (const period of ['', '  ', 'Não informado', '—']) {
    const cleared = await request('/api/students/s1', 'PATCH', { period });
    assert.equal(cleared.status, 200);
    assert.deepEqual(cleared.data, { ...result.data, period: '' });
  }
  assert.equal((await request('/api/appointments')).data.find((item) => item.studentId === 's1').period, '');
  assert.equal((await fresh.request('/api/students?q=202410238')).data[0].period, '');
});

test('editing a student keeps appointment and referral identification consistent', async (t) => {
  const { request } = await startServer(t);
  const original = (await request('/api/students?q=202410238')).data[0];
  const values = { name: ' Ana Oliveira Teste ', enrollment: '9988776600', course: ' Direito ', period: ' 7º período ', email: ' ana.teste@exemplo.edu.br ', phone: ' 79000000000 ' };
  const result = await request('/api/students/s1', 'PATCH', values);
  assert.equal(result.status, 200);
  assert.equal(result.data.id, original.id);
  assert.equal(result.data.status, original.status);
  assert.equal(result.data.createdAt, original.createdAt);
  assert.equal(result.data.name, 'Ana Oliveira Teste');
  assert.equal(result.data.course, 'Direito');
  assert.equal(result.data.period, '7º período');
  assert.equal(result.data.email, 'ana.teste@exemplo.edu.br');
  const appointmentRecord = (await request('/api/appointments')).data.find((item) => item.id === 'a1');
  assert.equal(appointmentRecord.student, result.data.name);
  assert.equal(appointmentRecord.enrollment, result.data.enrollment);
  assert.equal(appointmentRecord.course, result.data.course);
  assert.equal(appointmentRecord.period, result.data.period);
  assert.equal(appointmentRecord.kind, 'Organização dos estudos');
  const referral = (await request('/api/referrals')).data.find((item) => item.studentId === 's1');
  assert.equal(referral.student, result.data.name);
  assert.equal(referral.course, result.data.course);
  assert.equal(referral.subject, 'Apoio para organização dos estudos');
});

test('invalid student edits and duplicate enrollment leave all records unchanged', async (t) => {
  const { request, dataPath } = await startServer(t);
  await request('/api/students');
  const before = await fs.readFile(dataPath, 'utf8');
  for (const period of [null, 2, {}, [], 'x'.repeat(101)]) {
    const result = await request('/api/students/s1', 'PATCH', { period });
    assert.equal(result.status, 400);
    assert.match(result.data.error, /período/);
  }
  assert.equal((await request('/api/students/s1', 'PATCH', { enrollment: '202410239' })).status, 409);
  assert.equal((await request('/api/students/s1', 'PATCH', { email: 'invalid' })).status, 400);
  assert.equal((await request('/api/students/missing', 'PATCH', { period: '1º período' })).status, 404);
  assert.equal(await fs.readFile(dataPath, 'utf8'), before);
  assert.equal((await request('/api/students/s1', 'PATCH', { enrollment: '202410238' })).status, 200);
});

test('appointment validation rejects invalid calendar dates, times, durations and payloads', async (t) => {
  const { request } = await startServer(t);
  const invalid = [
    { date: '2030-02-30' }, { date: '2030-13-01' }, { date: '2/1/2030' },
    { time: '24:00' }, { time: '09:60' }, { time: '9:00' }, { time: 900 },
    { duration: 0 }, { duration: -20 }, { duration: 'NaN' }, { duration: '40.5' },
    { duration: 40.5 }, { duration: null }, { duration: true }, { duration: 1441 },
    { time: '23:40', duration: 40 }, { kind: '  ' }, { kind: {} }, { note: [] },
    { studentId: 'missing' },
  ];
  for (const patch of invalid) {
    const result = await request('/api/appointments', 'POST', { ...appointment, ...patch });
    assert.equal(result.status, 400, JSON.stringify(patch));
    assert.equal(typeof result.data.error, 'string');
  }
  assert.equal((await request('/api/appointments')).data.length, 19);
});

test('overlap checks reject intersecting appointments and accept adjacent intervals', async (t) => {
  const { request } = await startServer(t);
  const created = await request('/api/appointments', 'POST', appointment);
  assert.equal(created.status, 201);
  assert.equal(created.data.duration, 40);
  assert.equal(created.data.kind, 'Organização dos estudos');
  assert.equal((await request('/api/appointments', 'POST', { ...appointment, time: '09:20' })).status, 409);
  assert.equal((await request('/api/appointments', 'POST', { ...appointment, time: '08:40' })).status, 409);
  assert.equal((await request('/api/appointments', 'POST', { ...appointment, time: '09:40' })).status, 201);
  const updated = await request(`/api/appointments/${created.data.id}`, 'PATCH', { status: 'Concluído' });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.status, 'Concluído');
  assert.equal((await request(`/api/appointments/${created.data.id}`, 'PATCH', { status: 'unknown' })).status, 400);
  assert.equal((await request('/api/appointments?date=2030-01-02')).data.length, 2);
});

test('date query validation rejects impossible or structured values without crashing', async (t) => {
  const { request } = await startServer(t);
  for (const resource of ['appointments', 'dashboard']) {
    assert.equal((await request(`/api/${resource}?date=2030-02-30`)).status, 400);
    assert.equal((await request(`/api/${resource}?date[]=2030-01-02`)).status, 400);
    assert.equal((await request(`/api/${resource}?date=`)).status, 200);
  }
  assert.equal((await request('/api/health')).status, 200);
});

test('referrals validate text types, persist fields and reject coordination status changes', async (t) => {
  const { request } = await startServer(t);
  const body = { studentId: 's1', subject: ' Apoio acadêmico ', destination: ' Coordenação do curso ', context: ' Contexto de demonstração ', support: 'Ajuste pedagógico' };
  for (const invalid of [{ subject: 4 }, { context: null }, { support: [] }, { className: {} }, { note: null }]) {
    assert.equal((await request('/api/referrals', 'POST', { ...body, ...invalid })).status, 400);
  }
  const created = await request('/api/referrals', 'POST', body);
  assert.equal(created.status, 201);
  assert.equal(created.data.subject, 'Apoio acadêmico');
  assert.equal(created.data.context, 'Contexto de demonstração');
  assert.equal(created.data.createdAt, '2026-11-12');
  assert.equal(created.data.status, 'Registrado');
  const updated = await request(`/api/referrals/${created.data.id}`, 'PATCH', { status: 'Visualizado' });
  assert.equal(updated.status, 403);
  assert.equal((await request(`/api/referrals/${created.data.id}`, 'PATCH', { status: 'unknown' })).status, 403);
  assert.equal((await request('/api/referrals')).data.length, 5);
});

test('production serves the built frontend and SPA paths while API and asset misses stay 404', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'nae-server-test-dist-'));
  t.after(async () => {
    assert.ok(path.resolve(directory).startsWith(path.join(os.tmpdir(), 'nae-server-test-dist-')));
    await fs.rm(directory, { recursive: true, force: true });
  });
  await fs.mkdir(path.join(directory, 'assets'));
  await fs.writeFile(path.join(directory, 'index.html'), '<!doctype html><div id="root">NAE test build</div>');
  await fs.writeFile(path.join(directory, 'assets/app.js'), 'console.log("NAE");');
  const { request, origin } = await startServer(t, { distPath: directory });
  for (const route of ['/', '/agenda']) {
    const response = await fetch(`${origin}${route}`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /NAE test build/);
  }
  assert.equal((await fetch(`${origin}/assets/app.js`)).status, 200);
  assert.equal((await fetch(`${origin}/assets/missing.js`)).status, 404);
  const missingApi = await request('/api/missing');
  assert.equal(missingApi.status, 404);
  assert.equal(typeof missingApi.data.error, 'string');
});

test('appointment and referral changes keep a history and feed the audit log', async (t) => {
  const { request } = await startServer(t);
  const created = await request('/api/appointments', 'POST', { ...appointment, kind: '' });
  assert.equal(created.status, 201);
  assert.equal(created.data.kind, 'Acolhimento NAE');
  assert.equal(created.data.history.length, 1);
  const updated = await request(`/api/appointments/${created.data.id}`, 'PATCH', { status: 'Em acompanhamento', note: 'Combinados registrados.', returnTime: '10:00' });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.history.length, 3);
  assert.equal(updated.data.returnTime, '10:00');
  assert.equal((await request(`/api/appointments/${created.data.id}`, 'PATCH', { returnTime: '25:00' })).status, 400);

  const referral = await request('/api/referrals', 'POST', { studentId: 's2', subject: 'Adaptação acadêmica', destination: 'Coordenação', context: 'Contexto educacional.', status: 'Registrado' });
  assert.equal(referral.status, 201);
  assert.equal(referral.data.status, 'Registrado');
  const sent = await request(`/api/referrals/${referral.data.id}`, 'PATCH', { status: 'Pendente' });
  assert.equal(sent.status, 403);
  const edited = await request(`/api/referrals/${referral.data.id}`, 'PATCH', { context: 'Contexto educacional atualizado.' });
  assert.equal(edited.data.history.length, 2);

  const audit = await request('/api/audit');
  assert.equal(audit.status, 200);
  assert.ok(audit.data.length >= 3 + 4);
  assert.match(audit.data[0].id, /^AUD-\d{4}$/);
  assert.equal(audit.data[0].area, 'Encaminhamentos');
});

test('restricted records persist, validate and register consultations', async (t) => {
  const { request } = await startServer(t);
  const list = await request('/api/students/s1/records');
  assert.equal(list.status, 200);
  assert.deepEqual(list.data.map((item) => item.code), ['REG-001', 'REG-002', 'REG-003']);
  assert.equal((await request('/api/students/s1/records', 'POST', { title: 'Sem nome' })).status, 400);
  const created = await request('/api/students/s1/records', 'POST', { studentName: 'Ana Oliveira', title: 'Atestado recebido', documentType: 'Atestado', receivedDate: '2026-11-12' });
  assert.equal(created.status, 201);
  assert.equal(created.data.code, 'REG-004');
  assert.equal(created.data.kind, 'Documento recebido');
  const edited = await request(`/api/records/${created.data.id}`, 'PATCH', { internalNotes: 'Observação' });
  assert.equal(edited.data.history.length, 2);
  assert.equal((await request(`/api/records/${created.data.id}/consult`, 'POST', {})).status, 200);
  const audit = (await request('/api/audit')).data;
  assert.equal(audit[0].action, 'Consultou o registro REG-004');
  assert.deepEqual(audit[1].changes, ['Observações internas']);
  assert.equal((await request('/api/students/missing/records')).status, 404);
});
