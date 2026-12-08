import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVisualPreferences } from '../src/lib/accessibilityPreferences.js';

test('visual preferences migrate the previous contrast option without enabling speech', () => {
  assert.deepEqual(parseVisualPreferences('{"contrast":true,"reducedMotion":true,"enabled":true}'), { theme: 'light', reducedMotion: true });
  assert.deepEqual(parseVisualPreferences('{"theme":"dark","contrast":true}'), { theme: 'dark', reducedMotion: false });
  assert.deepEqual(parseVisualPreferences('{"theme":"default","contrast":true}'), { theme: 'default', reducedMotion: false });
});

test('invalid or unavailable visual preferences fall back safely', () => {
  for (const input of [null, 'null', 'broken', '{"theme":"unknown","reducedMotion":"true"}']) {
    assert.deepEqual(parseVisualPreferences(input), { theme: 'default', reducedMotion: false });
  }
});
