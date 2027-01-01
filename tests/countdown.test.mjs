import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countdownState, parseDeadline, remaining } from '../countdown.js';
import current from '../content/exam.json' with { type: 'json' };
import exam from './fixtures/2026.json' with { type: 'json' };

test('2027 uses two tentative Sundays and no invented registration or exemption dates', () => {
	assert.equal(current.mode, 'estimate');
	assert.equal(current.edition, 2027);
	assert.equal(current.gate, '2027-11-07T13:00:00-03:00');
	assert.equal(current.second, '2027-11-14');
	assert.equal(parseDeadline(current.gate), Date.UTC(2027, 10, 7, 16));
	for (const key of ['waiver', 'result', 'appeals', 'registration']) assert.deepEqual(current[key], []);
});

test('2026 calendar distinguishes the gate deadline and exam dates', () => {
	assert.equal(parseDeadline(exam.gate), Date.UTC(2026, 10, 8, 16));
	assert.equal(exam.second, '2026-11-15');
	assert.deepEqual(exam.waiver, ['2026-04-13', '2026-04-30']);
	assert.deepEqual(exam.result, ['2026-05-13']);
	assert.deepEqual(exam.appeals, ['2026-05-13', '2026-05-19']);
	assert.deepEqual(exam.registration, ['2026-05-25', '2026-06-12']);
});

test('only an official deadline can close the gates', () => {
	assert.equal(countdownState(1, 'estimate'), 'estimate');
	assert.equal(countdownState(1, 'official'), 'active');
	for (const left of [0, -1, -604800000]) {
		assert.equal(countdownState(left, 'estimate'), 'pending');
		assert.equal(countdownState(left, 'official'), 'closed');
	}
	for (const mode of ['estimate', 'official']) assert.equal(countdownState(NaN, mode), 'pending');
	assert.equal(countdownState(1, 'unknown'), 'pending');
});

test('reject missing dates, impossible dates and device-local time', () => {
	for (const date of [undefined, '', '2026-11-08', '2026-11-08T13:00:00',
		'2026-02-30T13:00:00Z', '2026-11-08T24:00:00Z', '2026-11-08T13:00:00-27:00']) {
		assert.ok(Number.isNaN(parseDeadline(date)));
		assert.deepEqual(remaining(parseDeadline(date)), ['--', '--', '--', '--']);
	}
});

test('round up at every boundary, freeze at the first deadline and never wrap days', () => {
	for (const [ms, result] of [
		[128 * 86400000, '128:00:00:00'], [86400001, '01:00:00:01'], [86399000, '00:23:59:59'],
		[3600000, '00:01:00:00'], [2160000, '00:00:36:00'], [2159000, '00:00:35:59'],
		[1001, '00:00:00:02'], [1, '00:00:00:01'], [0, '00:00:00:00'], [-604800000, '00:00:00:00'],
	]) assert.equal(remaining(ms).join(':'), result);
});
