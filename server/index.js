import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, 'data.json');
const app = express();
const port = Number(process.env.PORT || 3001);
app.use(express.json());

const initial = {
  students: [
    { id: 's1', name: 'Ana Oliveira', enrollment: '2024102386', course: 'Psicologia', period: '4º período', status: 'Em acompanhamento', email: 'ana.oliveira@exemplo.edu.br', phone: '(79) 90000-0001', createdAt: '2026-09-28' },
    { id: 's2', name: 'Lucas Santos', enrollment: '2024102390', course: 'Administração', period: '2º período', status: 'Em acompanhamento', email: 'lucas.santos@exemplo.edu.br', phone: '(79) 90000-0002', createdAt: '2026-09-27' },
    { id: 's3', name: 'Mariana Costa', enrollment: '2024102398', course: 'Enfermagem', period: '6º período', status: 'Em acolhimento', email: 'mariana.costa@exemplo.edu.br', phone: '(79) 90000-0003', createdAt: '2026-09-26' },
    { id: 's4', name: 'Pedro Almeida', enrollment: '2024102411', course: 'Psicologia', period: '2º período', status: 'Em acompanhamento', email: 'pedro.almeida@exemplo.edu.br', phone: '(79) 90000-0004', createdAt: '2026-09-25' },
    { id: 's5', name: 'Júlia Ribeiro', enrollment: '2024102420', course: 'Direito', period: '4º período', status: 'Em acompanhamento', email: 'julia.ribeiro@exemplo.edu.br', phone: '(79) 90000-0005', createdAt: '2026-09-24' },
    { id: 's6', name: 'Rafael Lima', enrollment: '2024102435', course: 'Ciência da Computação', period: '5º período', status: 'Em acompanhamento', email: 'rafael.lima@exemplo.edu.br', phone: '(79) 90000-0006', createdAt: '2026-09-23' },
  ],
  appointments: [
    { id: 'a1', studentId: 's1', student: 'Ana Oliveira', enrollment: '2024102386', course: 'Psicologia', period: '4º período', date: '2026-10-22', time: '09:00', duration: 40, kind: 'Organização dos estudos', status: 'Em acompanhamento', responsible: 'Equipe NAE', location: 'Sala do NAE', note: '' },
    { id: 'a2', studentId: 's2', student: 'Lucas Santos', enrollment: '2024102390', course: 'Administração', period: '2º período', date: '2026-10-22', time: '09:40', duration: 40, kind: 'Adaptação acadêmica', status: 'Em acolhimento', responsible: 'Equipe NAE', location: 'Sala do NAE', note: '' },
    { id: 'a3', studentId: 's3', student: 'Mariana Costa', enrollment: '2024102398', course: 'Enfermagem', period: '6º período', date: '2026-10-22', time: '10:20', duration: 40, kind: 'Suporte ao TCC', status: 'Enc. registrado', responsible: 'Equipe NAE', location: 'Sala do NAE', note: '' },
    { id: 'a4', studentId: 's4', student: 'Pedro Almeida', enrollment: '2024102411', course: 'Psicologia', period: '2º período', date: '2026-10-22', time: '11:00', duration: 40, kind: 'Planejamento acadêmico', status: 'Concluído', responsible: 'Equipe NAE', location: 'Sala do NAE', note: '' },
    { id: 'a5', studentId: 's5', student: 'Júlia Ribeiro', enrollment: '2024102420', course: 'Direito', period: '4º período', date: '2026-10-22', time: '14:00', duration: 40, kind: 'Revisão de materiais', status: 'Agendado', responsible: 'Equipe NAE', location: 'Sala do NAE', note: '' },
    { id: 'a6', studentId: 's6', student: 'Rafael Lima', enrollment: '2024102435', course: 'Ciência da Computação', period: '5º período', date: '2026-10-22', time: '14:40', duration: 40, kind: 'Demanda curricular', status: 'Agendado', responsible: 'Equipe NAE', location: 'Sala do NAE', note: '' },
  ],
  referrals: [
    { id: 'r1', studentId: 's1', student: 'Ana Oliveira', course: 'Psicologia', destination: 'Coordenação de Psicologia', subject: 'Organização dos estudos', status: 'Pendente', createdAt: '2026-10-22', note: 'Demonstração: registro ainda não enviado.' },
    { id: 'r2', studentId: 's3', student: 'Mariana Costa', course: 'Enfermagem', destination: 'Coordenação de Enfermagem', subject: 'Saúde coletiva', status: 'Pendente', createdAt: '2026-10-22', note: 'Demonstração: registro ainda não enviado.' },
    { id: 'r3', studentId: 's5', student: 'Júlia Ribeiro', course: 'Direito', destination: 'Coordenação de Direito', subject: 'Acompanhamento acadêmico', status: 'Pendente', createdAt: '2026-09-30', note: 'Demonstração: registro ainda não enviado.' },
  ],
};

function readDb() {
  if (!fs.existsSync(dataPath)) fs.writeFileSync(dataPath, JSON.stringify(initial, null, 2));
  return JSON.parse(fs.readFileSync(dataPath, 'utf8'));
}
function writeDb(db) { fs.writeFileSync(dataPath, JSON.stringify(db, null, 2)); }
function id(prefix) { return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; }
function minutes(value) { const [hours, mins] = value.split(':').map(Number); return hours * 60 + mins; }

app.get('/api/dashboard', (_req, res) => {
  const db = readDb();
  const today = new Date().toISOString().slice(0, 10);
  const appointments = db.appointments.filter((x) => x.date === today);
  res.json({
    today: appointments.length,
    accompanied: db.students.length,
    pending: db.referrals.filter((x) => x.status === 'Pendente').length,
    appointments: appointments.sort((a, b) => a.time.localeCompare(b.time)),
    referrals: db.referrals,
  });
});
app.get('/api/students', (req, res) => {
  const db = readDb(); const q = String(req.query.q || '').toLocaleLowerCase('pt-BR');
  res.json(db.students.filter((s) => `${s.name} ${s.enrollment} ${s.course}`.toLocaleLowerCase('pt-BR').includes(q)));
});
app.post('/api/students', (req, res) => {
  const { name, enrollment, course, period, email = '', phone = '' } = req.body;
  if (!name?.trim() || !/^\d+$/.test(enrollment || '') || !course?.trim()) return res.status(400).json({ error: 'Informe nome, matrícula numérica e curso.' });
  const db = readDb();
  if (db.students.some((s) => s.enrollment === enrollment)) return res.status(409).json({ error: 'Esta matrícula já está cadastrada.' });
  const student = { id: id('s'), name: name.trim(), enrollment, course: course.trim(), period: period || 'Não informado', email: email.trim(), phone: phone.trim(), status: 'Novo cadastro', createdAt: new Date().toISOString().slice(0, 10) };
  db.students.unshift(student); writeDb(db); res.status(201).json(student);
});
app.get('/api/appointments', (req, res) => {
  const db = readDb(); const date = String(req.query.date || '');
  res.json(db.appointments.filter((x) => !date || x.date === date).sort((a, b) => a.time.localeCompare(b.time)));
});
app.post('/api/appointments', (req, res) => {
  const { studentId, date, time, duration = 40, kind, location = 'Sala do NAE', note = '' } = req.body;
  const db = readDb(); const student = db.students.find((x) => x.id === studentId);
  if (!student || !date || !time || !kind) return res.status(400).json({ error: 'Preencha estudante, motivo, data e horário.' });
  const start = minutes(time); const end = start + Number(duration);
  const overlaps = db.appointments.some((x) => {
    if (x.date !== date) return false;
    const otherStart = minutes(x.time); const otherEnd = otherStart + Number(x.duration || 40);
    return start < otherEnd && otherStart < end;
  });
  if (overlaps) return res.status(409).json({ error: 'Este horário conflita com outro atendimento. Escolha outro horário.' });
  const appointment = { id: id('a'), studentId, student: student.name, enrollment: student.enrollment, course: student.course, period: student.period, date, time, duration: Number(duration), kind, status: 'Agendado', responsible: 'Equipe NAE', location, note: note.trim() };
  db.appointments.push(appointment); writeDb(db); res.status(201).json(appointment);
});
app.patch('/api/appointments/:id', (req, res) => {
  const db = readDb(); const appointment = db.appointments.find((x) => x.id === req.params.id);
  if (!appointment) return res.status(404).json({ error: 'Atendimento não encontrado.' });
  const allowed = ['Agendado', 'Em acolhimento', 'Em acompanhamento', 'Enc. registrado', 'Concluído', 'Remarcado'];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ error: 'Status inválido.' });
  appointment.status = req.body.status; writeDb(db); res.json(appointment);
});
app.get('/api/referrals', (_req, res) => res.json(readDb().referrals));
app.post('/api/referrals', (req, res) => {
  const { studentId, className = '', subject, destination, context, support = '', note = '' } = req.body;
  const db = readDb(); const student = db.students.find((x) => x.id === studentId);
  if (!student || !subject?.trim() || !destination?.trim() || !context?.trim()) return res.status(400).json({ error: 'Preencha estudante, motivo, setor destinatário e contexto educacional.' });
  const referral = {
    id: id('r'), studentId, student: student.name, course: student.course, className: className.trim(),
    destination: destination.trim(), subject: subject.trim(), context: context.trim(), support: support.trim(),
    note: note.trim() || 'Registro local de demonstração; nenhum envio foi realizado.', status: 'Pendente',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  db.referrals.unshift(referral); writeDb(db); res.status(201).json(referral);
});
app.patch('/api/referrals/:id', (req, res) => {
  const db = readDb(); const referral = db.referrals.find((x) => x.id === req.params.id);
  if (!referral) return res.status(404).json({ error: 'Encaminhamento não encontrado.' });
  if (!['Pendente', 'Visualizado', 'Concluído'].includes(req.body.status)) return res.status(400).json({ error: 'Status inválido.' });
  referral.status = req.body.status; writeDb(db); res.json(referral);
});
app.get('/api/health', (_req, res) => res.json({ ok: true, mode: 'demonstracao' }));
app.listen(port, () => console.log(`NAE API disponível em http://localhost:${port}`));
