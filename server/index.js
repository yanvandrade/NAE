import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerInformatives } from './informatives.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { registerAuth } from './auth.js';
import { registerAttachments } from './attachments.js';
import { validateAcademicSelection } from '../src/lib/academicOffer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SEED_VERSION = 2;
const SESSION_USER = 'Usuário NAE 01';

const appointmentStatuses = ['Agendado', 'Em acolhimento', 'Em acompanhamento', 'Enc. registrado', 'Concluído', 'Remarcado'];

function id(prefix) { return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; }
function minutes(value) { const [hours, mins] = value.split(':').map(Number); return hours * 60 + mins; }

export function brazilDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value);
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function brazilTime(value = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(value);
}
export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
const stamp = (date, time) => `${date}T${time}:00-03:00`;

/**
 * Demonstration data mirrors the Figma frames (agenda do dia, encaminhamentos, registros restritos
 * e auditoria) and is anchored on the day the data file is created, so the panels are never empty.
 */
export function buildSeed(today) {
  const d = (offset) => addDays(today, offset);
  const student = (id, name, enrollment, course, period, status, phone, createdOffset) => ({
    id, name, enrollment, course, period, status, className: '', shift: '', responsible: 'Equipe NAE',
    email: `${name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(' ', '.')}@exemplo.edu.br`,
    phone, createdAt: d(createdOffset),
  });
  const students = [
    student('s1', 'Ana Oliveira', '202410238', 'Psicologia', '4º período', 'Em acompanhamento', '(79) 90000-0001', -45),
    student('s2', 'Lucas Santos', '202410239', 'Administração', '2º período', 'Em acompanhamento', '(79) 90000-0002', -44),
    student('s3', 'Mariana Costa', '202410240', 'Enfermagem', '6º período', 'Em acompanhamento', '(79) 90000-0003', -43),
    student('s4', 'Pedro Almeida', '202410241', 'Psicologia', '2º período', 'Em acompanhamento', '(79) 90000-0004', -42),
    student('s5', 'Júlia Ribeiro', '202410242', 'Direito', '4º período', 'Em acolhimento', '(79) 90000-0005', -41),
    student('s6', 'Rafael Lima', '202410243', 'Ciência da Computação', '5º período', 'Em acompanhamento', '(79) 90000-0006', -40),
  ];
  const byId = Object.fromEntries(students.map((item) => [item.id, item]));
  const event = (date, time, text) => ({ id: id('h'), at: stamp(date, time), user: SESSION_USER, text });
  let sequence = 0;
  const appointment = (studentId, offset, time, kind, status, extra = {}) => {
    const s = byId[studentId]; const date = d(offset);
    return {
      id: `a${++sequence}`, studentId, student: s.name, enrollment: s.enrollment, course: s.course, period: s.period,
      date, time, duration: 40, kind, status, responsible: 'Equipe NAE', location: 'Sala do NAE', note: '',
      nextAction: '', returnDate: '', returnTime: '', returnResponsible: '',
      history: [event(addDays(date, -2), '16:10', 'Atendimento agendado.')], ...extra,
    };
  };
  const appointments = [
    appointment('s1', 0, '09:00', 'Organização dos estudos', 'Em acompanhamento', {
      note: 'Dificuldade com cronograma e entregas. Combinado: registrar a demanda à Coordenação e acompanhar.',
      nextAction: 'Acompanhar a demanda', returnDate: d(7), returnTime: '09:00', returnResponsible: 'Equipe NAE',
      history: [event(d(0), '09:00', 'Acolhimento sobre rotina de estudos.'), event(d(0), '09:35', `Demanda registrada; retorno em ${d(7).slice(8, 10)}/${d(7).slice(5, 7)}.`)],
    }),
    appointment('s2', 0, '09:40', 'Adaptação acadêmica', 'Em acolhimento'),
    appointment('s3', 0, '10:20', 'Suporte ao TCC', 'Enc. registrado'),
    appointment('s4', 0, '11:00', 'Planejamento acadêmico', 'Concluído'),
    appointment('s5', 0, '14:00', 'Revisão de matérias', 'Agendado'),
    appointment('s6', 0, '14:40', 'Demanda curricular', 'Agendado'),
    // Histórico das semanas anteriores (alimenta fichas e relatórios).
    appointment('s1', -14, '10:00', 'Retorno e acompanhamento', 'Concluído'),
    appointment('s1', -28, '09:00', 'Acolhimento pelo NAE', 'Concluído'),
    appointment('s2', -7, '14:00', 'Adaptação acadêmica', 'Concluído'),
    appointment('s3', -6, '09:40', 'Suporte ao TCC', 'Concluído'),
    appointment('s3', -20, '10:20', 'Organização dos estudos', 'Concluído'),
    appointment('s4', -5, '11:00', 'Planejamento acadêmico', 'Concluído'),
    appointment('s4', -12, '08:40', 'Apoio à aprendizagem', 'Concluído'),
    appointment('s5', -3, '14:40', 'Revisão de matérias', 'Concluído'),
    appointment('s5', -9, '13:20', 'Orientação pedagógica', 'Remarcado'),
    appointment('s6', -2, '15:20', 'Demanda curricular', 'Concluído'),
    appointment('s6', -10, '10:00', 'Nivelamento', 'Concluído'),
    appointment('s2', -1, '09:00', 'Orientação pedagógica', 'Concluído'),
    appointment('s1', 7, '09:00', 'Retorno e acompanhamento', 'Agendado'),
  ];
  const referral = (rid, studentId, className, subject, status, offset, context, support) => {
    const s = byId[studentId];
    return {
      id: rid, studentId, student: s.name, course: s.course, className, destination: 'Coordenação', subject, status,
      context, support, note: '', createdAt: d(offset),
      history: [{ id: id('h'), at: stamp(d(offset), '09:40'), user: SESSION_USER, text: 'Solicitação registrada • sem envio ou retorno pelo sistema.' }],
    };
  };
  const referrals = [
    referral('r1', 's1', 'Turma 1A', 'Apoio para organização dos estudos', 'Pendente', 0, 'Dificuldade para organizar cronograma e entregas.', 'Tempo adicional para atividades e provas\nAvaliação em formato ampliado\nApoio para organização dos estudos'),
    referral('r2', 's3', 'Turma 2B', 'Apoio para adaptação curricular', 'Pendente', -1, 'Necessidade de adaptação de materiais das disciplinas práticas.', ''),
    referral('r3', 's4', 'Turma 3C', 'Apoio para reforço acadêmico', 'Pendente', -4, 'Dificuldade em conteúdos introdutórios do curso.', ''),
    referral('r4', 's5', 'Turma 4D', 'Apoio para acompanhamento acadêmico', 'Registrado', -6, 'Acompanhamento das entregas do semestre.', ''),
  ];
  const record = (rid, code, kind, title, offset, values) => ({
    id: rid, code, studentId: 's1', studentName: 'Ana Oliveira', enrollment: '202410238', courseClass: 'Psicologia', kind, title,
    documentType: '', origin: '', documentDate: '', receivedDate: '', validity: '', context: '', internalNotes: '', attachmentName: '',
    createdAt: d(offset), updatedAt: d(offset), ...values,
  });
  const records = [
    record('rec1', 'REG-001', 'Registro interno', 'Acolhimento inicial', 0, {
      context: 'Solicitou apoio acadêmico e relatou dificuldade com materiais em fonte pequena.',
      internalNotes: 'Alinhar necessidades no próximo atendimento.',
      history: [
        { id: id('h'), at: stamp(d(0), '09:35'), user: SESSION_USER, text: 'Alterou as observações internas' },
        { id: id('h'), at: stamp(d(0), '09:10'), user: SESSION_USER, text: 'Criou o registro interno' },
      ],
    }),
    record('rec2', 'REG-002', 'Documento recebido', 'Declaração externa recebida', -3, {
      documentType: 'Declaração', origin: 'Emissor não informado', receivedDate: d(-3),
      context: 'Documento entregue pela estudante para conhecimento do NAE.',
      history: [{ id: id('h'), at: stamp(d(-3), '14:20'), user: SESSION_USER, text: 'Registrou documento recebido' }],
    }),
    record('rec3', 'REG-003', 'Registro interno', 'Retorno de acompanhamento', -14, {
      context: 'Retorno sobre a organização da rotina de estudos.',
      internalNotes: 'Manter acompanhamento quinzenal.',
      history: [{ id: id('h'), at: stamp(d(-14), '10:40'), user: SESSION_USER, text: 'Criou o registro interno' }],
    }),
  ];
  const audit = [
    { id: 'AUD-0101', user: SESSION_USER, at: stamp(d(0), '10:20'), type: 'Consulta', action: 'Consultou o registro REG-001', resource: 'REG-001', area: 'Registros restritos', result: 'Sucesso', changes: [] },
    { id: 'AUD-0102', user: SESSION_USER, at: stamp(d(0), '09:35'), type: 'Alteração', action: 'Alterou observações de REG-001', resource: 'REG-001', area: 'Registros restritos', result: 'Sucesso', changes: ['Observações internas'] },
    { id: 'AUD-0103', user: 'Usuário 02', at: stamp(d(0), '09:15'), type: 'Acesso', action: 'Tentativa de acesso ao recurso não autorizado', resource: 'Não exibido', area: 'Registros restritos', result: 'Recusado', changes: [] },
  ];
  return { meta: { seedVersion: SEED_VERSION, seededAt: today }, students, appointments, referrals, records, audit, auditSequence: 103 };
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
const validTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
function validText(value, max, required = false) {
  return typeof value === 'string' && value.trim().length <= max && (!required || value.trim().length > 0);
}
function studentFields(body, previous) {
  const { name, enrollment, course, period = '', email = '', phone = '', className, shift = '', responsible = 'Equipe NAE' } = body;
  if (!validText(name, 100, true) || typeof enrollment !== 'string' || !/^\d{1,30}$/.test(enrollment) || !validText(course, 100, true)) return { error: 'Informe nome, matrícula numérica e curso válidos.' };
  const missingPeriods = ['', 'nao informado', 'nao informada', 'a informar', 'nao definido', 'sem periodo', 'sem periodo definido', 'ainda sem periodo definido', '-', '—'];
  const normalizedPeriod = typeof period === 'string' ? period.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR') : '';
  if (!validText(period, 100)) return { error: 'Informe um período acadêmico válido ou deixe em branco.' };
  if (!validText(email, 254) || (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) || !validText(phone, 40) || (className !== undefined && !validText(className, 100))) return { error: 'Confira turma, e-mail e telefone.' };
  if (!validText(shift, 60) || !validText(responsible, 120)) return { error: 'Confira turno e responsável pelo acompanhamento.' };
  const academicChanged = !previous || course.trim() !== previous.course || shift !== (previous.shift || '');
  if (academicChanged && !validateAcademicSelection(course.trim(), shift)) return { error: 'Escolha um curso e um turno disponíveis para a unidade Aracaju.' };
  return { values: { name: name.trim(), enrollment, course: course.trim(), period: missingPeriods.includes(normalizedPeriod) ? '' : period.trim(), email: email.trim(), phone: phone.trim(), shift, responsible: responsible.trim() || 'Equipe NAE', ...(className === undefined ? {} : { className: className.trim() }) } };
}

const recordFields = { studentName: [120, true], enrollment: [30], courseClass: [120], kind: [40], title: [120, true], documentType: [80], origin: [160], documentDate: [10], receivedDate: [10], validity: [120], context: [2000], internalNotes: [1500], attachmentName: [200] };
function recordValues(input) {
  const values = {};
  for (const [field, [max, required]] of Object.entries(recordFields)) {
    const value = input[field] ?? '';
    if (!validText(value, max, required)) return { error: field === 'studentName' ? 'Informe o nome do estudante.' : 'Confira os campos do registro.' };
    values[field] = value.trim();
  }
  if (!['Registro interno', 'Documento recebido'].includes(values.kind)) values.kind = values.documentType ? 'Documento recebido' : 'Registro interno';
  if ((values.documentDate && !validDate(values.documentDate)) || (values.receivedDate && !validDate(values.receivedDate))) return { error: 'Informe datas válidas no registro.' };
  return { values };
}

export function createApp({ dataPath = process.env.NAE_DATA_PATH || path.join(__dirname, 'data.json'), distPath = path.join(__dirname, '../dist'), now = () => new Date(), ...authOptions } = {}) {
  const app = express();
  const actor = new AsyncLocalStorage();
  app.use((_req, _res, next) => actor.run({}, next));
  app.use(express.json({ limit: '8mb' }));
  app.use('/api', (req, res, next) => {
    if (['POST', 'PATCH'].includes(req.method) && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) return res.status(400).json({ error: 'Envie os dados em um objeto JSON.' });
    next();
  });
  const today = () => brazilDate(now());
  const nowStamp = () => stamp(today(), brazilTime(now()));

  function readDb() {
    if (fs.existsSync(dataPath)) {
      const db = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      // Evoluções são aditivas: nunca substituir cadastros ou registros existentes pelo seed.
      for (const key of ['students', 'appointments', 'referrals', 'records', 'audit']) if (!Array.isArray(db[key])) db[key] = [];
      return db;
    }
    fs.mkdirSync(path.dirname(dataPath), { recursive: true });
    const seed = buildSeed(today());
    fs.writeFileSync(dataPath, JSON.stringify(seed, null, 2));
    return seed;
  }
  function writeDb(db) {
    const temporaryPath = `${dataPath}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify(db, null, 2), { mode: 0o600 });
    fs.renameSync(temporaryPath, dataPath);
  }
  const historyEntry = (text) => ({ id: id('h'), at: nowStamp(), user: actor.getStore()?.user?.name || 'Sistema NAE', userId: actor.getStore()?.user?.id || '', text });
  function audit(db, { type, action, resource, area, result = 'Sucesso', changes = [] }) {
    db.auditSequence = (db.auditSequence || 100) + 1;
    db.audit = [{ id: `AUD-${String(db.auditSequence).padStart(4, '0')}`, user: actor.getStore()?.user?.name || 'Sistema NAE', userId: actor.getStore()?.user?.id || '', userEmail: actor.getStore()?.user?.email || '', at: nowStamp(), type, action, resource, area, result, changes }, ...(db.audit || [])];
  }
  const { requirePermission } = registerAuth(app, { readDb, writeDb, audit, id, now, dataPath, ...authOptions, setActor: (user) => { const context = actor.getStore(); if (context) context.user = user; } });
  app.use('/api', (req, res, next) => {
    let permission = '';
    const route = req.path;
    const write = req.method !== 'GET';
    if (route === '/dashboard') permission = 'appointments:read';
    else if (/^\/students\/[^/]+\/records/.test(route) || route.startsWith('/records/')) permission = write && !route.endsWith('/consult') ? 'records:write' : 'records:read';
    else if (route.startsWith('/students')) permission = write ? 'students:write' : 'students:read';
    else if (route.startsWith('/appointments')) permission = write ? 'appointments:write' : 'appointments:read';
    else if (route.startsWith('/referrals')) permission = write ? 'referrals:write' : 'referrals:read';
    else if (route.startsWith('/informatives')) permission = write ? 'informatives:write' : 'informatives:read';
    else if (route === '/audit') permission = 'audit:read';
    if (permission) return requirePermission(permission)(req, res, next);
    next();
  });
  registerAttachments(app, { readDb, writeDb, audit, historyEntry, now, dataPath, requirePermission });
  const studentView = (student, db) => ({ ...Object.fromEntries(['id', 'name', 'enrollment', 'course', 'period', 'status', 'className', 'shift', 'responsible', 'email', 'phone', 'createdAt'].filter((key) => Object.hasOwn(student, key)).map((key) => [key, student[key]])), hasRestrictedRecords: (db.records || []).some((record) => record.studentId === student.id) });

  app.get('/api/dashboard', (req, res) => {
    const date = req.query.date === undefined || req.query.date === '' ? today() : req.query.date;
    if (!validDate(date)) return res.status(400).json({ error: 'Informe uma data válida no formato AAAA-MM-DD.' });
    const db = readDb();
    const appointments = db.appointments.filter((x) => x.date === date);
    res.json({
      date,
      today: appointments.length,
      accompanied: db.students.length,
      pending: 0,
      appointments: appointments.sort((a, b) => a.time.localeCompare(b.time)).map(({ note, history, nextAction, returnResponsible, ...item }) => item),
      referrals: req.user.permissions.includes('referrals:read') ? db.referrals.map((item) => ({ ...item, status: 'Registrado' })) : [],
    });
  });

  app.get('/api/students', (req, res) => {
    const db = readDb(); const q = String(req.query.q || '').toLocaleLowerCase('pt-BR');
    res.json(db.students.filter((s) => (req.user.profile !== 'Aluno' || s.enrollment === req.user.identification) && `${s.name} ${s.enrollment} ${s.course}`.toLocaleLowerCase('pt-BR').includes(q)).map((student) => studentView(student, db)));
  });
  app.post('/api/students', (req, res) => {
    const { values, error } = studentFields(req.body);
    if (error) return res.status(400).json({ error });
    const db = readDb();
    if (db.students.some((s) => s.enrollment === values.enrollment)) return res.status(409).json({ error: 'Esta matrícula já está cadastrada.' });
    const student = { id: id('s'), className: '', ...values, status: 'Novo cadastro', createdAt: today() };
    db.students.unshift(student);
    audit(db, { type: 'Criação', action: `Cadastrou o estudante ${student.enrollment}`, resource: student.enrollment, area: 'Estudantes' });
    writeDb(db); res.status(201).json(studentView(student, db));
  });
  app.patch('/api/students/:id', (req, res) => {
    const db = readDb();
    const student = db.students.find((item) => item.id === req.params.id);
    if (!student) return res.status(404).json({ error: 'Estudante não encontrado.' });
    const editable = ['name', 'enrollment', 'course', 'period', 'email', 'phone', 'className', 'shift', 'responsible'];
    const changes = Object.fromEntries(editable.filter((key) => Object.hasOwn(req.body, key)).map((key) => [key, req.body[key]]));
    const { values, error } = studentFields({ ...student, ...changes }, student);
    if (error) return res.status(400).json({ error });
    if (db.students.some((item) => item.id !== student.id && item.enrollment === values.enrollment)) return res.status(409).json({ error: 'Esta matrícula já está cadastrada.' });
    const changed = Object.keys(values).filter((key) => values[key] !== student[key]);
    Object.assign(student, values);
    db.appointments.filter((item) => item.studentId === student.id).forEach((item) => Object.assign(item, { student: student.name, enrollment: student.enrollment, course: student.course, period: student.period }));
    db.referrals.filter((item) => item.studentId === student.id).forEach((item) => Object.assign(item, { student: student.name, course: student.course }));
    if (changed.length) audit(db, { type: 'Alteração', action: `Editou o cadastro ${student.enrollment}`, resource: student.enrollment, area: 'Estudantes', changes: changed });
    writeDb(db); res.json(studentView(student, db));
  });

  app.get('/api/appointments', (req, res) => {
    const date = req.query.date || '';
    if (date && !validDate(date)) return res.status(400).json({ error: 'Informe uma data válida no formato AAAA-MM-DD.' });
    const db = readDb();
    res.json(db.appointments.filter((x) => !date || x.date === date).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)));
  });
  app.post('/api/appointments', (req, res) => {
    const { studentId, date, time, duration = 40, kind = '', location = 'Sala do NAE', note = '' } = req.body;
    const db = readDb(); const student = db.students.find((x) => x.id === studentId);
    if (!student || typeof kind !== 'string' || (kind !== '' && !validText(kind, 120, true))) return res.status(400).json({ error: 'Preencha estudante e motivo educacional válidos.' });
    if (!validDate(date) || !validTime(time)) return res.status(400).json({ error: 'Informe uma data e um horário válidos.' });
    const durationValue = typeof duration === 'number' || (typeof duration === 'string' && /^\d+$/.test(duration)) ? Number(duration) : NaN;
    if (!Number.isInteger(durationValue) || durationValue <= 0 || durationValue > 1440) return res.status(400).json({ error: 'Informe uma duração válida em minutos.' });
    if (!validText(location, 120) || !validText(note, 4000)) return res.status(400).json({ error: 'Confira o local e a observação do atendimento.' });
    const start = minutes(time); const end = start + durationValue;
    if (end > 1440) return res.status(400).json({ error: 'O atendimento deve terminar no mesmo dia.' });
    const overlaps = db.appointments.some((x) => {
      if (x.date !== date) return false;
      const otherStart = minutes(x.time); const otherEnd = otherStart + Number(x.duration || 40);
      return start < otherEnd && otherStart < end;
    });
    if (overlaps) return res.status(409).json({ error: 'Este horário conflita com outro atendimento. Escolha outro horário.' });
    const appointment = {
      id: id('a'), studentId, student: student.name, enrollment: student.enrollment, course: student.course, period: student.period,
      date, time, duration: durationValue, kind: kind.trim() || 'Acolhimento NAE', status: 'Agendado', responsible: 'Equipe NAE',
      location: location.trim() || 'Sala do NAE', note: note.trim(), nextAction: '', returnDate: '', returnTime: '', returnResponsible: '',
      history: [historyEntry('Atendimento agendado.')],
    };
    db.appointments.push(appointment);
    audit(db, { type: 'Criação', action: `Agendou atendimento de ${student.name.split(' ')[0]} em ${date.split('-').reverse().join('/')}`, resource: appointment.id.toUpperCase(), area: 'Agenda' });
    writeDb(db); res.status(201).json(appointment);
  });
  app.patch('/api/appointments/:id', (req, res) => {
    const db = readDb(); const appointment = db.appointments.find((x) => x.id === req.params.id);
    if (!appointment) return res.status(404).json({ error: 'Atendimento não encontrado.' });
    if (req.body.status !== undefined && !appointmentStatuses.includes(req.body.status)) return res.status(400).json({ error: 'Status inválido.' });
    const fields = ['note', 'nextAction', 'returnDate', 'returnTime', 'returnResponsible'];
    if (fields.some((key) => req.body[key] !== undefined && !validText(req.body[key], key === 'note' ? 4000 : 250))) return res.status(400).json({ error: 'Confira os dados do acompanhamento.' });
    if (req.body.returnDate && !validDate(req.body.returnDate)) return res.status(400).json({ error: 'Informe uma data de retorno válida.' });
    if (req.body.returnTime && !validTime(req.body.returnTime)) return res.status(400).json({ error: 'Informe um horário de retorno válido.' });
    const labels = { note: 'Síntese e combinados', nextAction: 'Próxima ação', returnDate: 'Data do retorno', returnTime: 'Horário do retorno', returnResponsible: 'Responsável pelo retorno' };
    const changed = fields.filter((key) => req.body[key] !== undefined && req.body[key].trim() !== (appointment[key] || ''));
    const history = appointment.history || [];
    if (req.body.status !== undefined && req.body.status !== appointment.status) {
      history.push(historyEntry(`Status alterado para “${req.body.status === 'Enc. registrado' ? 'Encaminhamento registrado' : req.body.status}”.`));
      audit(db, { type: 'Alteração', action: `Alterou o status do atendimento de ${appointment.student.split(' ')[0]}`, resource: appointment.id.toUpperCase(), area: 'Agenda', changes: ['Status'] });
      appointment.status = req.body.status;
    }
    fields.forEach((key) => { if (req.body[key] !== undefined) appointment[key] = req.body[key].trim(); });
    if (changed.length) {
      const summary = changed.includes('note') && appointment.note ? appointment.note.slice(0, 120) + (appointment.note.length > 120 ? '…' : '') : `Atualizou: ${changed.map((key) => labels[key].toLocaleLowerCase('pt-BR')).join(', ')}.`;
      history.push(historyEntry(summary));
      audit(db, { type: 'Alteração', action: `Atualizou o registro do atendimento de ${appointment.student.split(' ')[0]}`, resource: appointment.id.toUpperCase(), area: 'Agenda', changes: changed.map((key) => labels[key]) });
    }
    appointment.history = history;
    writeDb(db); res.json(appointment);
  });

  app.get('/api/referrals', (req, res) => res.json(['Professor', 'Coordenador'].includes(req.user.profile) ? [] : readDb().referrals.map((item) => ({ ...item, status: 'Registrado' }))));
  app.post('/api/referrals', (req, res) => {
    const { studentId, className = '', subject, destination, context, support = '', note = '' } = req.body;
    if (Object.hasOwn(req.body, 'status') && req.body.status !== 'Registrado') return res.status(403).json({ error: 'A situação da Coordenação não pode ser alterada pelo NAE.' });
    const db = readDb(); const student = db.students.find((x) => x.id === studentId);
    if (!student || !validText(subject, 120, true) || !validText(destination, 120, true) || !validText(context, 220, true)) return res.status(400).json({ error: 'Preencha estudante, motivo, setor destinatário e contexto educacional válidos.' });
    if (!validText(className, 100) || !validText(support, 600) || !validText(note, 500)) return res.status(400).json({ error: 'Confira turma, apoio solicitado e observações.' });
    const referral = {
      id: id('r'), studentId, student: student.name, course: student.course, className: className.trim(),
      destination: destination.trim(), subject: subject.trim(), context: context.trim(), support: support.trim(),
      note: note.trim(), status: 'Registrado', createdAt: today(),
      history: [historyEntry('Solicitação registrada • sem envio ou retorno pelo sistema.')],
    };
    db.referrals.unshift(referral);
    audit(db, { type: 'Criação', action: `Registrou encaminhamento de ${student.name.split(' ')[0]}`, resource: referral.id.toUpperCase(), area: 'Encaminhamentos' });
    writeDb(db); res.status(201).json(referral);
  });
  app.patch('/api/referrals/:id', (req, res) => {
    const db = readDb(); const referral = db.referrals.find((x) => x.id === req.params.id);
    if (!referral) return res.status(404).json({ error: 'Encaminhamento não encontrado.' });
    if (Object.hasOwn(req.body, 'status') || Object.hasOwn(req.body, 'statusCoord')) return res.status(403).json({ error: 'A situação da Coordenação não pode ser alterada pelo NAE.' });
    const editable = ['studentId', 'className', 'subject', 'destination', 'context', 'support', 'note'];
    const hasChanges = editable.some((key) => Object.hasOwn(req.body, key));
    const history = referral.history || [];
    if (hasChanges) {
      const proposed = { className: '', context: '', support: '', note: '', ...referral, ...Object.fromEntries(editable.filter((key) => Object.hasOwn(req.body, key)).map((key) => [key, req.body[key]])) };
      const student = db.students.find((item) => item.id === proposed.studentId);
      if (!student || !validText(proposed.subject, 120, true) || !validText(proposed.destination, 120, true) || !validText(proposed.context, 220, true) || !validText(proposed.className, 100) || !validText(proposed.support, 600) || !validText(proposed.note, 500)) return res.status(400).json({ error: 'Confira os dados do encaminhamento.' });
      const changed = editable.filter((key) => proposed[key].trim() !== (referral[key] || ''));
      editable.forEach((key) => { referral[key] = proposed[key].trim(); });
      referral.student = student.name; referral.course = student.course;
      if (changed.length) {
        history.push(historyEntry('Encaminhamento editado pela equipe NAE.'));
        audit(db, { type: 'Alteração', action: `Editou encaminhamento de ${student.name.split(' ')[0]}`, resource: referral.id.toUpperCase(), area: 'Encaminhamentos', changes: changed });
      }
    }
    referral.history = history;
    writeDb(db); res.json({ ...referral, status: 'Registrado' });
  });

  app.get('/api/students/:id/records', (req, res) => {
    const db = readDb();
    if (!db.students.some((item) => item.id === req.params.id)) return res.status(404).json({ error: 'Estudante não encontrado.' });
    audit(db, { type: 'Consulta', action: 'Consultou os registros restritos do estudante', resource: req.params.id, area: 'Registros restritos' }); writeDb(db);
    res.json((db.records || []).filter((item) => item.studentId === req.params.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.code.localeCompare(a.code)).map(({ attachmentStorageKey: omitted, ...record }) => record));
  });
  app.get('/api/records/:id', (req, res) => {
    const db = readDb(); const record = db.records.find((item) => item.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado.' });
    audit(db, { type: 'Consulta', action: `Consultou o registro ${record.code}`, resource: record.code, area: 'Registros restritos' }); writeDb(db);
    const { attachmentStorageKey: omitted, ...safe } = record; res.json(safe);
  });
  app.post('/api/records/:id/consult', (req, res) => {
    const db = readDb(); const record = (db.records || []).find((item) => item.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado.' });
    audit(db, { type: 'Consulta', action: `Consultou o registro ${record.code}`, resource: record.code, area: 'Registros restritos' });
    writeDb(db); res.json({ ok: true });
  });
  app.post('/api/students/:id/records', (req, res) => {
    const db = readDb(); const student = db.students.find((item) => item.id === req.params.id);
    if (!student) return res.status(404).json({ error: 'Estudante não encontrado.' });
    const { values, error } = recordValues(req.body);
    if (error) return res.status(400).json({ error });
    db.records = db.records || [];
    const code = `REG-${String(db.records.length + 1).padStart(3, '0')}`;
    const record = { id: id('rec'), code, studentId: student.id, ...values, createdAt: today(), updatedAt: today(), history: [historyEntry(values.kind === 'Documento recebido' ? 'Registrou documento recebido' : 'Criou o registro interno')] };
    db.records.unshift(record);
    audit(db, { type: 'Criação', action: `Criou o registro ${code}`, resource: code, area: 'Registros restritos' });
    writeDb(db); res.status(201).json(record);
  });
  app.patch('/api/records/:id', (req, res) => {
    const db = readDb(); const record = (db.records || []).find((item) => item.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado.' });
    const { values, error } = recordValues({ ...record, ...Object.fromEntries(Object.keys(recordFields).filter((key) => Object.hasOwn(req.body, key)).map((key) => [key, req.body[key]])) });
    if (error) return res.status(400).json({ error });
    const labels = { studentName: 'Nome do estudante', enrollment: 'Matrícula', courseClass: 'Curso / turma', kind: 'Tipo de registro', title: 'Título', documentType: 'Tipo de documento', origin: 'Origem', documentDate: 'Data do documento', receivedDate: 'Data de recebimento', validity: 'Validade', context: 'Contexto educacional', internalNotes: 'Observações internas', attachmentName: 'Anexo' };
    const changed = Object.keys(values).filter((key) => values[key] !== (record[key] || ''));
    if (changed.length) {
      Object.assign(record, values, { updatedAt: today() });
      record.history = [historyEntry(changed.length === 1 ? `Alterou ${labels[changed[0]].toLocaleLowerCase('pt-BR')}` : `Alterou ${changed.length} campos do registro`), ...(record.history || [])];
      audit(db, { type: 'Alteração', action: `Alterou ${changed.length === 1 ? labels[changed[0]].toLocaleLowerCase('pt-BR') : 'campos'} de ${record.code}`, resource: record.code, area: 'Registros restritos', changes: changed.map((key) => labels[key]) });
      writeDb(db);
    }
    const { attachmentStorageKey: omitted, ...safe } = record; res.json(safe);
  });

  app.get('/api/audit', (_req, res) => res.json(readDb().audit || []));
  app.get('/api/health', (_req, res) => res.json({ ok: true, mode: 'demonstracao' }));
  registerInformatives(app, { readDb, writeDb, id, today, audit, actor: () => actor.getStore()?.user, now });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Recurso não encontrado.' }));
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path !== '/' && path.extname(req.path)) return next();
    const indexPath = path.join(distPath, 'index.html');
    if (!fs.existsSync(indexPath)) return next();
    res.sendFile(indexPath);
  });
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'O JSON enviado é inválido.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'A solicitação excede o tamanho permitido.' });
    console.error(error);
    res.status(500).json({ error: 'Não foi possível concluir a solicitação.' });
  });
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3001);
  createApp().listen(port, () => console.log(`NAE disponível em http://localhost:${port}`));
}
