const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;

export const FOCUS_PRESETS = Object.freeze({ short: 25, long: 50 });
export const BREAK_DURATION_MINUTES = 5;

function durationToMs(minutes) {
    const milliseconds = minutes * MS_PER_MINUTE;
    if (!Number.isInteger(minutes) || minutes <= 0 || !Number.isSafeInteger(milliseconds)) {
        throw new RangeError('Timer duration must be a positive whole number of minutes representable in milliseconds.');
    }
    return milliseconds;
}

export function formatRemainingTime(remainingMs) {
    if (!Number.isFinite(remainingMs)) throw new RangeError('Remaining time must be finite.');
    const seconds = Math.ceil(Math.max(0, remainingMs) / MS_PER_SECOND);
    const minutes = Math.floor(seconds / 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

// Pass a study task's estimatedDuration as durationMinutes. The clock must
// return nondecreasing millisecond timestamps; tests can supply a fake clock.
export function createFocusTimer({ durationMinutes = FOCUS_PRESETS.short, now = () => performance.now() } = {}) {
    let durationMs = durationToMs(durationMinutes);
    let remainingMs = durationMs;
    let deadline;
    let status = 'idle';

    function beginRunning() {
        deadline = now() + remainingMs;
        status = 'running';
        return true;
    }

    function getSnapshot() {
        if (status === 'running') {
            // Delayed reads still see the elapsed time; no scheduled ticks are needed.
            remainingMs = Math.max(0, deadline - now());
            if (remainingMs === 0) status = 'completed';
        }
        return { status, remainingMs };
    }

    return {
        start() {
            return status === 'idle' && beginRunning();
        },
        pause() {
            if (status !== 'running' || getSnapshot().status === 'completed') return false;
            status = 'paused';
            return true;
        },
        resume() {
            return status === 'paused' && beginRunning();
        },
        reset(minutes = durationMs / MS_PER_MINUTE) {
            durationMs = durationToMs(minutes);
            remainingMs = durationMs;
            status = 'idle';
        },
        getSnapshot
    };
}
