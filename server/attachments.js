import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const maxSize = 5 * 1024 * 1024;
const signatures = {
  'application/pdf': (bytes) => bytes.subarray(0, 5).toString() === '%PDF-',
  'image/png': (bytes) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  'image/jpeg': (bytes) => bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
};
export function registerAttachments(app, { readDb, writeDb, audit, historyEntry, now, dataPath, requirePermission }) {
  const directory = path.resolve(path.dirname(dataPath), 'restricted-attachments');
  const filePath = (storageKey) => typeof storageKey === 'string' && /^[a-f0-9]{48}$/.test(storageKey) ? path.join(directory, storageKey) : '';
  const permissions = [requirePermission('records:read'), requirePermission('records:attachments')];
  app.get('/api/records/:id/attachment', ...permissions, (req, res) => {
    const db = readDb(); const record = db.records.find((item) => item.id === req.params.id);
    const location = filePath(record?.attachmentStorageKey);
    if (!record?.attachment || !location || !fs.existsSync(location)) return res.status(404).json({ error: 'Anexo não encontrado.' });
    audit(db, { type: 'Consulta', action: `Baixou o anexo de ${record.code}`, resource: record.code, area: 'Registros restritos' }); writeDb(db);
    res.set('X-Content-Type-Options', 'nosniff');
    res.type(record.attachment.mimeType);
    res.attachment(record.attachment.name);
    res.sendFile(location);
  });
  app.post('/api/records/:id/attachment', ...permissions, (req, res) => {
    const db = readDb(); const record = db.records.find((item) => item.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado.' });
    const { name, mimeType, data } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 200 || /[\x00-\x1f\\/]/.test(name) || !Object.hasOwn(signatures, mimeType) || typeof data !== 'string' || data.length > Math.ceil(maxSize / 3) * 4 || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) return res.status(400).json({ error: 'Envie um PDF, PNG ou JPG de até 5 MB, com nome e conteúdo válidos.' });
    const bytes = Buffer.from(data, 'base64');
    if (!bytes.length || bytes.length > maxSize || bytes.toString('base64') !== data || !signatures[mimeType](bytes)) return res.status(400).json({ error: 'O conteúdo do arquivo não corresponde a PDF, PNG ou JPG válido (até 5 MB).' });
    const storageKey = crypto.randomBytes(24).toString('hex');
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(filePath(storageKey), bytes, { mode: 0o600, flag: 'wx' });
    const previous = filePath(record.attachmentStorageKey);
    record.attachment = { name: name.trim(), mimeType, size: bytes.length, uploadedAt: now().toISOString() };
    record.attachmentName = name.trim(); record.attachmentStorageKey = storageKey; record.updatedAt = now().toISOString().slice(0, 10);
    record.history = [historyEntry('Anexou documento ao registro'), ...(record.history || [])];
    audit(db, { type: 'Alteração', action: `Anexou documento a ${record.code}`, resource: record.code, area: 'Registros restritos', changes: ['Anexo'] });
    writeDb(db);
    if (previous && fs.existsSync(previous)) fs.unlinkSync(previous);
    const { attachmentStorageKey: omitted, ...safe } = record; res.status(201).json(safe);
  });
  app.delete('/api/records/:id/attachment', ...permissions, (req, res) => {
    const db = readDb(); const record = db.records.find((item) => item.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado.' });
    const location = filePath(record.attachmentStorageKey);
    delete record.attachmentStorageKey; delete record.attachment; record.attachmentName = '';
    record.history = [historyEntry('Removeu o anexo do registro'), ...(record.history || [])];
    audit(db, { type: 'Alteração', action: `Removeu anexo de ${record.code}`, resource: record.code, area: 'Registros restritos', changes: ['Anexo'] }); writeDb(db);
    if (location && fs.existsSync(location)) fs.unlinkSync(location);
    res.json(record);
  });
}
