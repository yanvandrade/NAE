import assert from 'node:assert/strict';
import test from 'node:test';
import { getSupportAnswer, getSupportSuggestions, redactSupportQuestion } from '../src/lib/supportKnowledge.js';

test('support distinguishes demo entry from approved accounts without inventing recovery delivery', () => {
  const demo = getSupportAnswer('QUAL E-MAIL E SENHA PARA ENTRAR?', { demo: true });
  assert.equal(demo.id, 'access');
  assert.ok(demo.paragraphs.some((text) => text.includes('123')));
  const approved = getSupportAnswer('Esqueci minha senha', { demo: false });
  assert.ok(approved.paragraphs.some((text) => text.includes('administrador')));
  assert.ok(approved.paragraphs.every((text) => !text.includes('qualquer senha')));
});

test('support resolves publication scheduling and return forecasts to their actual workflows', () => {
  assert.equal(getSupportAnswer('Como agendar um informativo?').id, 'publications');
  const followUp = getSupportAnswer('Já salvei a data do retorno, está agendado?');
  assert.equal(followUp.id, 'follow-up');
  assert.ok(followUp.paragraphs.some((text) => text.includes('não reserva um horário')));
  const referrals = getSupportAnswer('A coordenação já visualizou meu encaminhamento?');
  assert.equal(referrals.id, 'referrals');
  assert.ok(referrals.paragraphs.some((text) => text.includes('não confirma envio')));
});

test('support never offers a protected navigation action to anonymous or ungranted users', () => {
  assert.equal(getSupportAnswer('Como anexar um documento?', { isAuthenticated: false }).action, undefined);
  assert.equal(getSupportAnswer('Como consultar relatórios?', { isAuthenticated: true, permissions: ['students:read'] }).action, undefined);
  const agenda = getSupportAnswer('Como agendar atendimento?', { isAuthenticated: true, permissions: ['students:read', 'appointments:read'] });
  assert.equal(agenda.action.page, 'agenda');
  assert.equal(getSupportAnswer('Como ouvir a tela?').action.type, 'accessibility');
});

test('unknown questions and clinical requests receive bounded help, while document requirements remain useful', () => {
  assert.equal(getSupportAnswer('Como faço o pagamento da mensalidade?').id, 'unknown');
  assert.equal(getSupportAnswer('Qual remédio devo tomar?').id, 'clinical');
  assert.equal(getSupportAnswer('Qual o diagnóstico da estudante Ana?').id, 'clinical');
  assert.equal(getSupportAnswer('Preciso de laudo para acolhimento?').id, 'documents');
  assert.equal(getSupportAnswer('Como filtrar?', { currentPage: 'agenda' }).id, 'agenda');
});

test('suggestions fit entry context and transcript redacts common direct identifiers', () => {
  assert.equal(getSupportSuggestions('', false)[0].id, 'access');
  assert.equal(getSupportSuggestions('informatives', true)[0].id, 'publications');
  const redacted = redactSupportQuestion('Meu e-mail pessoa@exemplo.com e CPF 123.456.789-00 telefone (79) 99999-1234');
  assert.ok(!redacted.includes('pessoa@exemplo.com'));
  assert.ok(!redacted.includes('123.456.789-00'));
  assert.ok(!redacted.includes('99999-1234'));
});
