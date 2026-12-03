
import test from 'node:test';
import assert from 'node:assert/strict';

import {
    createFocusTimer,
    formatRemainingTime,
    FOCUS_PRESETS,
    BREAK_DURATION_MINUTES
} from '../static/js/focus.js';

const MINUTE = 60_000;

function setup(durationMinutes = 25) {
    let time = 0;

    const timer = createFocusTimer({
        durationMinutes,
        now: () => time
    });

    return {
        timer,
        advance(ms) {
            time += ms;
        }
    };
}

test('default timer starts idle with 25 minutes remaining', () => {
    const timer = createFocusTimer();

    assert.deepEqual(timer.getSnapshot(), {
        status: 'idle',
        remainingMs: 25 * MINUTE
    });
});

test('focus presets and break duration are correct', () => {
    assert.equal(FOCUS_PRESETS.short, 25);
    assert.equal(FOCUS_PRESETS.long, 50);
    assert.equal(BREAK_DURATION_MINUTES, 5);
});

test('supports preset, break and custom task durations', () => {
    for (const minutes of [25, 50, 5, 75, 90, 1440]) {
        const { timer } = setup(minutes);

        assert.equal(
            timer.getSnapshot().remainingMs,
            minutes * MINUTE
        );
    }
});

test('starting changes timer status to running', () => {
    const { timer } = setup();

    assert.equal(timer.start(), true);
    assert.equal(timer.getSnapshot().status, 'running');
});

test('duplicate starts do not restart the countdown', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(5 * MINUTE);

    assert.equal(timer.start(), false);
    assert.equal(timer.getSnapshot().remainingMs, 20 * MINUTE);
});

test('elapsed time is calculated accurately', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(90_500);

    assert.equal(
        timer.getSnapshot().remainingMs,
        25 * MINUTE - 90_500
    );
});

test('delayed reads do not introduce countdown drift', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(20 * MINUTE);

    assert.deepEqual(timer.getSnapshot(), {
        status: 'running',
        remainingMs: 5 * MINUTE
    });
});

test('pausing preserves remaining time', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(5 * MINUTE);

    assert.equal(timer.pause(), true);

    advance(10 * MINUTE);

    assert.deepEqual(timer.getSnapshot(), {
        status: 'paused',
        remainingMs: 20 * MINUTE
    });
});

test('resuming excludes time spent paused', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(5 * MINUTE);
    timer.pause();

    advance(10 * MINUTE);

    assert.equal(timer.resume(), true);

    advance(3 * MINUTE);

    assert.deepEqual(timer.getSnapshot(), {
        status: 'running',
        remainingMs: 17 * MINUTE
    });
});

test('pause and resume preserve fractional milliseconds', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(1234.5);
    timer.pause();

    advance(5000);
    timer.resume();
    advance(765.5);

    assert.equal(
        timer.getSnapshot().remainingMs,
        25 * MINUTE - 2000
    );
});

test('timer completes at the exact deadline', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(25 * MINUTE);

    assert.deepEqual(timer.getSnapshot(), {
        status: 'completed',
        remainingMs: 0
    });
});

test('completed timer remains at zero beyond the deadline', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(30 * MINUTE);

    assert.equal(timer.getSnapshot().remainingMs, 0);

    advance(10 * MINUTE);

    assert.deepEqual(timer.getSnapshot(), {
        status: 'completed',
        remainingMs: 0
    });
});

test('pausing after an unread deadline detects completion', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(26 * MINUTE);

    assert.equal(timer.pause(), false);
    assert.equal(timer.getSnapshot().status, 'completed');
});

test('invalid state transitions are rejected', () => {
    const { timer, advance } = setup();

    assert.equal(timer.pause(), false);
    assert.equal(timer.resume(), false);

    timer.start();

    assert.equal(timer.resume(), false);

    timer.pause();

    assert.equal(timer.pause(), false);
    assert.equal(timer.start(), false);

    timer.resume();
    advance(25 * MINUTE);
    timer.getSnapshot();

    assert.equal(timer.start(), false);
    assert.equal(timer.pause(), false);
    assert.equal(timer.resume(), false);
});

test('reset restores the original duration from every state', () => {
    for (const status of ['idle', 'running', 'paused', 'completed']) {
        const { timer, advance } = setup();

        if (status !== 'idle') timer.start();

        if (status === 'paused') timer.pause();

        if (status === 'completed') {
            advance(25 * MINUTE);
            timer.getSnapshot();
        }

        timer.reset();

        assert.deepEqual(timer.getSnapshot(), {
            status: 'idle',
            remainingMs: 25 * MINUTE
        });
    }
});

test('reset can configure a new duration', () => {
    const { timer } = setup();

    timer.start();
    timer.reset(50);

    assert.deepEqual(timer.getSnapshot(), {
        status: 'idle',
        remainingMs: 50 * MINUTE
    });

    timer.reset();

    assert.equal(timer.getSnapshot().remainingMs, 50 * MINUTE);
});

test('invalid timer durations are rejected', () => {
    for (const duration of [
        0, -1, 1.5, NaN, Infinity, '25', null,
        Number.MAX_SAFE_INTEGER
    ]) {
        assert.throws(
            () => createFocusTimer({ durationMinutes: duration }),
            RangeError
        );
    }
});

test('invalid reset preserves the existing timer', () => {
    const { timer, advance } = setup();

    timer.start();
    advance(MINUTE);

    assert.throws(() => timer.reset(0), RangeError);

    assert.deepEqual(timer.getSnapshot(), {
        status: 'running',
        remainingMs: 24 * MINUTE
    });
});

test('remaining time is formatted correctly', () => {
    assert.equal(formatRemainingTime(25 * MINUTE), '25:00');
    assert.equal(formatRemainingTime(65_000), '01:05');
    assert.equal(formatRemainingTime(60_001), '01:01');
    assert.equal(formatRemainingTime(1001), '00:02');
    assert.equal(formatRemainingTime(1), '00:01');
    assert.equal(formatRemainingTime(0), '00:00');
    assert.equal(formatRemainingTime(-1000), '00:00');
    assert.equal(formatRemainingTime(120 * MINUTE), '120:00');
});

test('non-finite remaining time is rejected', () => {
    for (const value of [NaN, Infinity, -Infinity]) {
        assert.throws(() => formatRemainingTime(value), RangeError);
    }
});

test('default clock supports starting the timer', () => {
    const timer = createFocusTimer();

    assert.equal(timer.start(), true);

    const snapshot = timer.getSnapshot();

    assert.equal(snapshot.status, 'running');
    assert.ok(snapshot.remainingMs > 0);
    assert.ok(snapshot.remainingMs <= 25 * MINUTE);
});
