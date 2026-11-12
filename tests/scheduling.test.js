import test from 'node:test';
import assert from 'node:assert/strict';
import { availableTimes } from '../src/lib/scheduling.js';

test('a booking blocks starts inside it even when start times differ', () => {
  const times = availableTimes([{ time: '09:00', duration: 40 }], 40);
  assert.ok(!times.includes('08:40'));
  assert.ok(!times.includes('09:20'));
  assert.ok(times.includes('08:00'));
  assert.ok(times.includes('10:00'));
});

test('availability uses the requested duration and allows adjacent appointments', () => {
  const appointments = [{ time: '08:40', duration: 40 }];
  assert.ok(availableTimes(appointments, 40).includes('08:00'));
  assert.ok(!availableTimes(appointments, 50).includes('08:00'));
  assert.ok(availableTimes(appointments, 50).includes('09:20'));
});
