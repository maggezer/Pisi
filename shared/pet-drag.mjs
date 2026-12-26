// Pisi held by the pointer (docs/design-plan.md §3.5): it hangs from its
// scruff, its body swings behind the hand, and when let go it falls back onto
// the day ruler's line and lands there. Pure: the caller passes the time that
// went by.
//
// Lengths are px at the usual 2× size times `scale`; `y` is 0 on the line and
// negative above it.

export const PISI_PET_DRAG_START_PX = 5;
const LIFT_MS = 360;
const GRAVITY = 0.0026;
const MAX_THROW = 0.9;
const HOP = 50;
const SWING_AT = 0.14;
const FLING_AT = 0.55;

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const near = (dt, ms) => 1 - Math.exp(-dt / ms);

/** The pet is picked up where it stands. */
export function createPisiPetDrag({ x, y = 0, direction = 1 }) {
    return { mode: 'held', time: 0, x, y, vx: 0, vy: 0, lag: 0, direction };
}

/** What a held pet shows: first the lift, then by how fast the hand goes. */
export function getPisiPetDragAnimation(drag, { still = false } = {}) {
    if (drag.mode !== 'held') return drag.mode;
    if (still) return 'held';
    if (drag.time < LIFT_MS) return 'lift';
    const speed = Math.abs(drag.lag);
    if (speed > FLING_AT) return 'fling';
    return speed > SWING_AT ? 'swing' : 'held';
}

/** `dt` ms later with the hand at `target` (where the pet's own corner should be). */
export function movePisiPetDrag(drag, { dt, target, scale = 1 }) {
    if (!(dt > 0)) return drag;
    const x = drag.x + (target.x - drag.x) * near(dt, 28);
    const y = drag.y + (target.y - drag.y) * near(dt, 28);
    const vx = drag.vx + ((x - drag.x) / dt / scale - drag.vx) * near(dt, 70);
    const vy = drag.vy + ((y - drag.y) / dt / scale - drag.vy) * near(dt, 70);
    const lag = drag.lag + (vx - drag.lag) * near(dt, 110);
    const direction = Math.abs(lag) > SWING_AT ? Math.sign(lag) : drag.direction;
    return { ...drag, time: drag.time + dt, x, y, vx, vy, lag, direction };
}

/** Let go: it flies on with the hand's speed; from below the line it hops back up over it. */
export function dropPisiPetDrag(drag, { scale = 1 } = {}) {
    const vy = drag.y > 0 ? -Math.sqrt(2 * GRAVITY * (drag.y / scale + HOP)) : clamp(drag.vy, MAX_THROW);
    return { ...drag, mode: 'fall', time: 0, vx: clamp(drag.vx, MAX_THROW), vy };
}

/** `dt` ms of falling between the line's ends; `mode` becomes `land` when it is on the line. */
export function fallPisiPetDrag(drag, { dt, maxX, scale = 1 }) {
    const vy = drag.vy + GRAVITY * dt;
    const y = drag.y + vy * dt * scale;
    const free = drag.x + drag.vx * dt * scale;
    const x = Math.max(0, Math.min(maxX, free));
    // It bounces off the window's sides.
    const vx = x === free ? drag.vx : drag.vx * -0.4;
    const direction = Math.abs(vx) > 0.05 ? Math.sign(vx) : drag.direction;
    if (y >= 0 && vy > 0) return { ...drag, mode: 'land', time: 0, x, y: 0, vx: 0, vy: 0, direction };
    return { ...drag, time: drag.time + dt, x, y, vx, vy, direction };
}
