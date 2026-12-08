const statuses = new Set(['Rascunho', 'Agendado', 'Publicado', 'Encerrado', 'Retirado']);
const audiences = new Set(['Somente alunos', 'Alunos e professores']);
const channels = new Set(['Nenhuma', 'E-mail', 'WhatsApp', 'Ambos']);
const fields = ['title', 'description', 'category', 'eventDate', 'eventTime', 'location', 'room', 'floor', 'audience', 'notification', 'publishStart', 'publishEnd', 'seats', 'capacity', 'registrationLink', 'bannerData', 'bannerName', 'status'];

const fieldLabels = { title: 'Título', description: 'Descrição', category: 'Categoria', eventDate: 'Data do evento', eventTime: 'Horário do evento', location: 'Local', room: 'Sala', floor: 'Andar', audience: 'Público', notification: 'Notificações', publishStart: 'Início da publicação', publishEnd: 'Fim da publicação', seats: 'Vagas', capacity: 'Quantidade de vagas', registrationLink: 'Link de inscrição', bannerData: 'Banner', bannerName: 'Banner', status: 'Situação' };

const seedPublications = () => [
  { id: 'info-1', title: 'Oficina de organização dos estudos', description: 'Oficina do NAE para planejar atividades, organizar entregas e melhorar a rotina de estudos.', category: 'Atividade', eventDate: '2026-11-19', eventTime: '14:00', location: 'Sala de apoio NAE • UNINASSAU Aracaju', audience: 'Somente alunos', notification: 'Nenhuma', publishStart: '2026-11-03T08:00', publishEnd: '2026-11-19T18:00', status: 'Publicado' },
  { id: 'info-2', title: 'Palestra: inclusão no cotidiano acadêmico', description: 'Encontro de orientação sobre inclusão e práticas de acolhimento no cotidiano acadêmico.', category: 'Palestra', eventDate: '2026-11-25', eventTime: '18:30', location: 'UNINASSAU Aracaju', audience: 'Alunos e professores', notification: 'WhatsApp', publishStart: '2026-11-10T08:00', publishEnd: '2026-11-25T20:00', status: 'Agendado' },
  { id: 'info-3', title: 'Campanha de acolhimento acadêmico', description: 'Atividades de acolhimento e orientação para estudantes e professores.', category: 'Campanha', eventDate: '2026-10-22', eventTime: '09:00', audience: 'Alunos e professores', notification: 'Ambos', publishStart: '2026-10-15T08:00', publishEnd: '2026-10-22T18:00', status: 'Encerrado' },
  { id: 'info-4', title: 'Oficina de apoio ao TCC', description: 'Orientações para organizar o planejamento e as etapas do trabalho de conclusão de curso.', category: 'Atividade', eventDate: '', eventTime: '', audience: 'Somente alunos', notification: 'Nenhuma', publishStart: '2026-12-01T08:00', publishEnd: '', status: 'Rascunho' },
  { id: 'info-5', title: 'Acolhimento inicial para novos ingressantes', description: 'Apresentação dos serviços de apoio e acolhimento aos novos estudantes.', category: 'Campanha', eventDate: '2026-10-12', eventTime: '09:00', audience: 'Somente alunos', notification: 'E-mail', publishStart: '2026-10-05T08:00', publishEnd: '2026-10-12T18:00', status: 'Retirado' },
].map((item) => ({ room: '', floor: '', location: '', seats: 'Ilimitadas', capacity: '', registrationLink: '', bannerData: '', bannerName: '', ...item, createdAt: '2026-11-02T15:40:00-03:00', updatedAt: '2026-11-03T08:00:00-03:00', history: [
  { id: `${item.id}-published`, action: ({ Publicado: 'Publicou', Agendado: 'Agendou', Encerrado: 'Encerrou', Retirado: 'Retirou publicação', Rascunho: 'Criou' })[item.status], detail: `Estado demonstrativo: ${item.status}.`, responsible: 'Equipe NAE', at: `${item.publishStart}:00-03:00`, notification: item.notification, result: 'Salvo localmente · sem envio externo' },
  { id: `${item.id}-created`, action: 'Criou', detail: 'Informativo salvo como rascunho.', responsible: 'Equipe NAE', at: '2026-11-02T15:40:00-03:00', notification: 'Nenhuma', result: 'Salvo localmente · sem envio externo' },
] }));

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function validDateTime(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(value) && validDate(value.slice(0, 10));
}

function validate(input) {
  const values = { title: '', description: '', category: '', eventDate: '', eventTime: '', location: '', room: '', floor: '', audience: 'Somente alunos', notification: 'Nenhuma', publishStart: '', publishEnd: '', seats: 'Ilimitadas', capacity: '', registrationLink: '', bannerData: '', bannerName: '', status: 'Rascunho', ...input };
  for (const [field, max] of Object.entries({ title: 180, description: 5000, category: 80, eventDate: 10, eventTime: 5, location: 300, room: 100, floor: 100, publishStart: 16, publishEnd: 16, registrationLink: 2000, bannerName: 200 })) {
    if (typeof values[field] !== 'string' || values[field].trim().length > max) return { error: 'Confira os campos do informativo.' };
    values[field] = values[field].trim();
  }
  if (!values.title) return { error: 'Informe o título do informativo.' };
  if (!statuses.has(values.status) || !audiences.has(values.audience) || !channels.has(values.notification) || !['Ilimitadas', 'Limitadas'].includes(values.seats)) return { error: 'Confira situação, público, notificações e vagas.' };
  if (values.status !== 'Rascunho' && (!values.description || !values.publishStart)) return { error: 'Informe a descrição e o início da publicação.' };
  if ((values.eventDate && !validDate(values.eventDate)) || (values.eventTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(values.eventTime))) return { error: 'Informe uma data e um horário válidos para o evento.' };
  if ((values.publishStart && !validDateTime(values.publishStart)) || (values.publishEnd && !validDateTime(values.publishEnd))) return { error: 'Informe datas e horários válidos para a publicação.' };
  if (values.publishEnd && (!values.publishStart || values.publishEnd <= values.publishStart)) return { error: 'O fim da publicação deve ser posterior ao início.' };
  if (values.seats === 'Limitadas') {
    if (!/^\d+$/.test(String(values.capacity)) || !Number.isSafeInteger(Number(values.capacity)) || Number(values.capacity) <= 0) return { error: 'Informe uma quantidade positiva de vagas.' };
    values.capacity = Number(values.capacity);
  } else values.capacity = '';
  if (values.registrationLink) {
    try { if (!['http:', 'https:'].includes(new URL(values.registrationLink).protocol)) return { error: 'Use um link de inscrição http ou https.' }; }
    catch { return { error: 'Informe um link de inscrição válido.' }; }
  }
  if (typeof values.bannerData !== 'string') return { error: 'Confira a imagem do banner.' };
  if (values.bannerData) {
    const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(values.bannerData);
    if (!match || Buffer.from(match[2], 'base64').length > 5 * 1024 * 1024) return { error: 'O banner deve ser PNG ou JPG, com até 5 MB.' };
  } else values.bannerName = '';
  return { values: Object.fromEntries(fields.map((field) => [field, values[field]])) };
}

export function registerInformatives(app, { readDb, writeDb, id, audit = () => {}, actor = () => null, now = () => new Date() }) {
  function publications(db) {
    if (!Array.isArray(db.informatives)) {
      db.informatives = seedPublications();
      writeDb(db);
    }
    return db.informatives;
  }
  const externalProfile = (req) => ['Aluno', 'Professor', 'Coordenador'].includes(req.user?.profile);
  function visiblePublication(item, profile) {
    if (profile === 'Coordenador' || item.status !== 'Publicado') return false;
    if (profile === 'Professor' && item.audience !== 'Alunos e professores') return false;
    if (profile === 'Aluno' && !audiences.has(item.audience)) return false;
    const current = now().getTime();
    const start = new Date(`${item.publishStart}:00-03:00`).getTime();
    const end = item.publishEnd ? new Date(`${item.publishEnd}:00-03:00`).getTime() : Infinity;
    return Number.isFinite(start) && current >= start && current < end;
  }
  const entry = (action, detail, notification) => ({ id: id('ih'), action, detail, responsible: actor()?.name || 'Equipe NAE', responsibleId: actor()?.id || '', at: now().toISOString(), notification, result: 'Salvo localmente · sem envio externo' });
  app.get('/api/informatives', (req, res) => {
    const db = readDb();
    const items = publications(db);
    res.json(externalProfile(req) ? items.filter((item) => visiblePublication(item, req.user.profile)).map((item) => ({ id: item.id, ...Object.fromEntries(fields.map((field) => [field, item[field]])) })) : items);
  });
  app.get('/api/informatives/:id/history', (req, res) => {
    if (externalProfile(req)) return res.status(403).json({ error: 'O histórico de publicação é restrito à gestão dos informativos.' });
    const db = readDb();
    const item = publications(db).find((publication) => publication.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Informativo não encontrado.' });
    res.json(item.history || []);
  });
  app.post('/api/informatives', (req, res) => {
    const { values, error } = validate(req.body);
    if (error) return res.status(400).json({ error });
    const db = readDb();
    const records = publications(db);
    const at = now().toISOString();
    const item = { id: id('info'), ...values, createdAt: at, updatedAt: at, history: [entry('Criou', `Informativo salvo como ${values.status.toLocaleLowerCase('pt-BR')}.`, values.notification)] };
    records.unshift(item);
    audit(db, { type: 'Criação', action: `Criou o informativo “${item.title}”`, resource: item.id.toUpperCase(), area: 'Informativos' });
    writeDb(db); res.status(201).json(item);
  });
  app.patch('/api/informatives/:id', (req, res) => {
    const db = readDb();
    const item = publications(db).find((publication) => publication.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Informativo não encontrado.' });
    const changes = Object.fromEntries(fields.filter((field) => Object.hasOwn(req.body, field)).map((field) => [field, req.body[field]]));
    const { values, error } = validate({ ...item, ...changes });
    if (error) return res.status(400).json({ error });
    const action = values.status === item.status ? 'Editou' : ({ Rascunho: 'Salvou rascunho', Agendado: 'Agendou', Publicado: 'Publicou', Encerrado: 'Encerrou', Retirado: 'Retirou publicação' })[values.status];
    const changedFields = [...new Set(fields.filter((key) => String(values[key] ?? '') !== String(item[key] ?? '')).map((key) => fieldLabels[key]))];
    Object.assign(item, values, { updatedAt: now().toISOString(), history: [entry(action, values.status === 'Rascunho' ? 'Conteúdo salvo sem publicação.' : `Situação atualizada: ${values.status}.`, values.notification), ...(item.history || [])] });
    const auditAction = ({ 'Retirou publicação': 'Retirou a publicação de', 'Salvou rascunho': 'Salvou como rascunho' })[action] || action;
    audit(db, { type: 'Alteração', action: `${auditAction} o informativo “${item.title}”`.replace('de o informativo', 'do informativo'), resource: item.id.toUpperCase(), area: 'Informativos', changes: changedFields });
    writeDb(db); res.json(item);
  });
}
