import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseLocalPortugueseVoice, normalizeSpeechText } from '../src/lib/speech.js';

test('speech never selects an online voice and prefers local Brazilian Portuguese', () => {
  const online = { name: 'Online PT-BR', lang: 'pt-BR', localService: false };
  const localEnglish = { name: 'English', lang: 'en-US', localService: true };
  const localPortuguese = { name: 'Português', lang: 'pt-PT', localService: true };
  const localBrazilian = { name: 'Português Brasil', lang: 'pt-BR', localService: true };
  assert.equal(chooseLocalPortugueseVoice([online, localEnglish]), null);
  assert.equal(chooseLocalPortugueseVoice([online, localPortuguese]), localPortuguese);
  assert.equal(chooseLocalPortugueseVoice([localPortuguese, online, localBrazilian]), localBrazilian);
  assert.equal(chooseLocalPortugueseVoice([]), null);
});

test('long visible text is bounded before it enters a speech queue', () => {
  assert.equal(normalizeSpeechText('  Texto\n de  apoio.  '), 'Texto de apoio.');
  const text = normalizeSpeechText('Uma orientação legível. '.repeat(200));
  assert.ok(text.length <= 601);
  assert.ok(text.endsWith('.'));
});
