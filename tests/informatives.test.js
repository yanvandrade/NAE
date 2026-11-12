import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { registerInformatives } from '../server/informatives.js';

async function start(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'nae-informatives-test-'));
  const file = path.join(directory, 'data.json');
  const original = { students: [{ id: 's1', name: 'Teste' }], appointments: [], referrals: [], preserved: 'keep' };
  await fs.writeFile(file, JSON.stringify(original));
  const readDb = () => JSON.parse(fsSync.readFileSync(file, 'utf8'));
  const writeDb = (db) => fsSync.writeFileSync(file, JSON.stringify(db));
  const app = express();
  app.use(express.json({ limit: '8mb' }));
  let sequence = 0;
  registerInformatives(app, { readDb, writeDb, id: (prefix) => `${prefix}-${++sequence}` });
  const server = await new Promise((resolve) => { const listening = app.listen(0, '127.0.0.1', () => resolve(listening)); });
  t.after(async () => {
    await new Promise((resolve, reject) => { server.close((error) => error ? reject(error) : resolve()); server.closeAllConnections(); });
    assert.ok(path.resolve(directory).startsWith(path.join(os.tmpdir(), 'nae-informatives-test-')));
    await fs.rm(directory, { recursive: true, force: true });
  });
  const request = async (url, method = 'GET', body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, { method, ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    return { status: response.status, data: await response.json() };
  };
  return { request, readDb, original };
}

test('informatives initialize once without replacing existing student or application data', async (t) => {
  const { request, readDb, original } = await start(t);
  const first = await request('/api/informatives');
  assert.equal(first.status, 200);
  assert.equal(first.data.length, 5);
  assert.deepEqual(first.data.map((item) => item.status), ['Publicado', 'Agendado', 'Encerrado', 'Rascunho', 'Retirado']);
  assert.equal((await request('/api/informatives')).data.length, 5);
  assert.deepEqual(readDb().students, original.students);
  assert.equal(readDb().preserved, 'keep');
});

test('a draft can be saved, edited, published, ended and inspected through persisted history', async (t) => {
  const { request, readDb } = await start(t);
  const draft = await request('/api/informatives', 'POST', { title: '  Oficina de teste  ', status: 'Rascunho', id: 'ignored', history: [{ action: 'forged' }] });
  assert.equal(draft.status, 201);
  assert.equal(draft.data.title, 'Oficina de teste');
  assert.notEqual(draft.data.id, 'ignored');
  assert.equal(draft.data.history[0].action, 'Criou');
  const id = draft.data.id;
  const edited = await request(`/api/informatives/${id}`, 'PATCH', { description: 'Orientação acadêmica de teste.', publishStart: '2030-01-02T08:00', eventDate: '2030-01-03', status: 'Agendado', notification: 'WhatsApp' });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.title, 'Oficina de teste');
  assert.equal(edited.data.history[0].action, 'Agendou');
  assert.equal(edited.data.createdAt, draft.data.createdAt);
  assert.equal((await request(`/api/informatives/${id}`, 'PATCH', { status: 'Publicado' })).status, 200);
  assert.equal((await request(`/api/informatives/${id}`, 'PATCH', { status: 'Encerrado' })).status, 200);
  const history = await request(`/api/informatives/${id}/history`);
  assert.equal(history.data.length, 4);
  assert.deepEqual(history.data.map((item) => item.action), ['Encerrou', 'Publicou', 'Agendou', 'Criou']);
  assert.ok(history.data.every((item) => item.result.includes('sem envio externo')));
  assert.ok(history.data.every((item) => item.responsible === 'Equipe NAE'));
  assert.equal(readDb().informatives.find((item) => item.id === id).status, 'Encerrado');
});

test('event, period, seats, links and banners validate before changing stored publications', async (t) => {
  const { request, readDb } = await start(t);
  await request('/api/informatives');
  const before = readDb();
  const body = { title: 'Publicação válida', description: 'Contexto acadêmico.', publishStart: '2030-01-02T08:00', status: 'Publicado' };
  const invalid = [
    { title: '  ' }, { description: '' }, { status: 'invalid' }, { audience: 'public' },
    { notification: 'SMS' }, { publishStart: '' }, { publishStart: '2030-02-30T08:00' },
    { publishStart: '2030-01-02T25:00' }, { publishEnd: '2030-01-01T08:00' },
    { eventDate: '2030-02-30' }, { eventTime: '25:10' }, { title: 100 },
    { registrationLink: 'javascript:alert(1)' }, { registrationLink: 'not-a-link' },
    { seats: 'Limitadas', capacity: 0 }, { seats: 'Limitadas', capacity: '1.5' },
    { bannerData: 'data:image/svg+xml;base64,PHN2Zz4=' }, { bannerData: 123 },
  ];
  for (const patch of invalid) {
    const response = await request('/api/informatives', 'POST', { ...body, ...patch });
    assert.equal(response.status, 400, JSON.stringify(patch));
    assert.equal(typeof response.data.error, 'string');
  }
  assert.deepEqual(readDb(), before);
  assert.equal((await request('/api/informatives/info-1', 'PATCH', { publishEnd: '2000-01-01T08:00' })).status, 400);
  assert.deepEqual(readDb(), before);
  const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
  const valid = await request('/api/informatives', 'POST', { ...body, seats: 'Limitadas', capacity: '20', bannerData: image, bannerName: 'banner.png', registrationLink: 'https://example.com/inscricao' });
  assert.equal(valid.status, 201);
  assert.equal(valid.data.capacity, 20);
  assert.equal(readDb().informatives[0].bannerData, image);
  const removed = await request(`/api/informatives/${valid.data.id}`, 'PATCH', { bannerData: '', seats: 'Ilimitadas' });
  assert.equal(removed.data.bannerName, '');
  assert.equal(removed.data.capacity, '');
});

test('oversized banners and unknown history records return useful errors', async (t) => {
  const { request } = await start(t);
  const bannerData = `data:image/png;base64,${Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64')}`;
  const oversized = await request('/api/informatives', 'POST', { title: 'Banner grande', bannerData });
  assert.equal(oversized.status, 400);
  assert.match(oversized.data.error, /5 MB/);
  assert.equal((await request('/api/informatives/missing/history')).status, 404);
  assert.equal((await request('/api/informatives/missing', 'PATCH', { title: 'Outro' })).status, 404);
});
