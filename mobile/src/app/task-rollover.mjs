// The task day rollover on the phone (docs/task-plan.md §3.2.3, the desktop's
// task.rollover.v1): repeating tasks whose due day has passed move on to
// today, and the last day the phone had Pisi open keeps an open row in its
// diary, also for a task seen due that day that another device moved on. That
// day and the tasks seen due on it are a device setting (preferences.mjs),
// never project data.
// The rollover runs when the project opens, when the day changes (in the
// foreground at midnight, or on resume) and after tasks came in from sync.

import { getPisiTodayIsoDate, recordPisiTaskDaySeen, stepPisiTaskActiveDay } from '../../../shared/task-model.mjs';

/**
 * `tasks` is the task controller, `preferences` the app preferences, `now`
 * the clock, `setTimer`/`clearTimer` the window's timers. `onNewDay(day)` runs
 * when the midnight timer finds a new day. Returns `{ run, stop }`: `run()`
 * resolves when the rollover asked for has run (a call while one runs runs it
 * once more afterwards).
 */
export function createTaskRollover({ tasks, preferences, now, setTimer, clearTimer, onNewDay = () => {} }) {
    let running = null;
    let again = false;
    let timer = null;
    let stopped = false;

    async function runOnce() {
        const today = getPisiTodayIsoDate(now());
        const step = stepPisiTaskActiveDay(preferences.getTaskActiveDay(), today);
        const result = await tasks.rollover({ activeDay: step.activeDay, seenDue: step.seenDue });
        // The day, and the tasks seen due on it (pisi-error.md §5k), are kept once the tasks were read:
        // a phone that could not read them did not show them that day.
        if (result) preferences.setTaskActiveDay(recordPisiTaskDaySeen(step.state, result.dueToday));
        return result;
    }

    function schedule() {
        clearTimer(timer);
        if (stopped) return;
        const clock = now();
        const next = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate() + 1, 0, 0, 5);
        timer = setTimer(
            () => {
                onNewDay(getPisiTodayIsoDate(now()));
                void run();
            },
            Math.max(1000, next.getTime() - clock.getTime())
        );
    }

    function run() {
        if (stopped) return Promise.resolve(null);
        if (running) {
            again = true;
            return running;
        }
        running = (async () => {
            let result = null;
            do {
                again = false;
                result = await runOnce();
            } while (again && !stopped);
            return result;
        })();
        return running.finally(() => {
            running = null;
            schedule();
        });
    }

    return {
        run,
        stop() {
            stopped = true;
            clearTimer(timer);
        }
    };
}
