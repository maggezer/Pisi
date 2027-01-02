// The day ruler (docs/design-plan.md TM3): the strip of days along the bottom
// of the Pisi tab. A day is picked by tapping it; scrolling only moves along
// the strip (§1.4). On its left the month's name opens the date picker and,
// when another day than today is selected, "Today" goes back; on its right
// "Calendar" opens the month with its marks. A gold double rule runs along its top; Pisi walks on it (TM6, pet.mjs).

import { describeDay, renderDayDots } from '../../ui/month-grid.mjs';
import { diffIsoDays, formatMonthName, getWeekdayNames, isoToDate } from '../../ui/dates.mjs';
import { h } from '../../ui/dom.mjs';
import { icon } from '../../ui/icons.mjs';
import { renderDoubleRule } from '../../ui/ornaments.mjs';
import { PISI_RULER_RADIUS, getRulerDays, isLateDay } from './day-model.mjs';

// The strip is rebuilt around the selected day before the user can reach its end.
const REANCHOR_AT = PISI_RULER_RADIUS - 15;

/**
 * `label` names the ruler for screen readers. The owner answers a tapped day
 * (`onSelect`), the month's name (`onPickDate`), "Today" (`onToday`) and "Calendar" (`onCalendar`).
 */
export function createDayRuler({ label, onSelect, onPickDate, onToday, onCalendar }) {
    const monthText = h('span', { class: 'pisi-ruler-month-text' });
    const month = h(
        'button',
        { type: 'button', class: 'pisi-ruler-month', 'aria-haspopup': 'dialog', dataset: { action: 'pick-date' }, onClick: () => onPickDate() },
        monthText,
        icon('chevron-down')
    );
    const today = h('button', {
        type: 'button',
        class: 'pisi-ruler-today',
        dataset: { action: 'go-today' },
        onClick() {
            onToday();
            month.focus();
        }
    });
    const calendar = h('button', { type: 'button', class: 'pisi-ruler-calendar', dataset: { action: 'calendar' }, onClick: () => onCalendar() });
    const track = h('div', { class: 'pisi-ruler-track', dataset: { ruler: 'track' } });
    const element = h(
        'aside',
        { class: 'pisi-ruler', 'aria-label': label },
        renderDoubleRule({ className: 'pisi-ruler-rule' }),
        h('div', { class: 'pisi-ruler-head' }, month, today, calendar),
        track
    );
    let shown = null;
    let anchor = null;
    // The frame that starts the slide to a newly selected day.
    let slide = null;

    const itemOf = (isoDate) => track.querySelector(`[data-date="${isoDate}"]`);
    const reducedMotion = () => Boolean(track.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    /** Brings a day to the middle of the strip; `smooth` slides there, unless motion is reduced (TV5). */
    function centre(isoDate, smooth = false) {
        const item = itemOf(isoDate);
        if (!item) return;
        const left = Math.max(0, item.offsetLeft - (track.clientWidth - item.offsetWidth) / 2);
        const view = track.ownerDocument.defaultView;
        if (slide !== null) view.cancelAnimationFrame(slide);
        slide = null;
        if (!smooth || reducedMotion() || typeof track.scrollTo !== 'function' || !view?.requestAnimationFrame) {
            track.scrollLeft = left;
            return;
        }
        // On the next frame: a slide started by the tap's own click is stopped by the end of that touch.
        slide = view.requestAnimationFrame(() => {
            slide = null;
            track.scrollTo({ left, behavior: 'smooth' });
        });
    }

    function renderDays({ selected, today: todayDate, locale, marks, labels }) {
        const weekdays = getWeekdayNames(locale);
        track.replaceChildren(
            ...getRulerDays(anchor).map((day) => {
                const late = isLateDay(day, { today: todayDate, marks });
                const name = describeDay(day, { locale, today: todayDate, marks, labels });
                return h(
                    'button',
                    {
                        type: 'button',
                        class: `pisi-ruler-day${late ? ' pisi-ruler-day-late' : ''}`,
                        'aria-label': late ? `${name}, ${labels.late}` : name,
                        'aria-pressed': day === selected ? 'true' : 'false',
                        'aria-current': day === todayDate ? 'date' : null,
                        dataset: { date: day },
                        onClick: () => onSelect(day)
                    },
                    // Monday first: getDay() is 0 on Sunday.
                    h('span', { class: 'pisi-ruler-weekday', 'aria-hidden': 'true' }, weekdays[(isoToDate(day).getDay() + 6) % 7]),
                    h('span', { class: 'pisi-ruler-face', 'aria-hidden': 'true' }, Number(day.slice(8, 10))),
                    renderDayDots(day, marks)
                );
            })
        );
    }

    // A turned phone changes the strip's width, a larger font the days': the selected day is brought back into view.
    let width = '';
    const View = track.ownerDocument.defaultView;
    const resize = View?.ResizeObserver
        ? new View.ResizeObserver(() => {
              const next = `${track.clientWidth}/${track.scrollWidth}`;
              if (!shown || next === width) return;
              width = next;
              centre(shown.selected);
          })
        : null;
    resize?.observe(track);

    return {
        element,
        /** Draws the ruler for `selected`. Nothing is rebuilt when nothing it shows has changed; a new day slides to the middle. */
        show({ selected, today: todayDate, locale, marks, labels }) {
            const key = JSON.stringify([selected, todayDate, locale, [...marks.tasks].sort(), [...marks.diary].sort(), labels]);
            if (shown?.key === key) return;
            const previous = shown?.selected ?? null;
            const hadFocus = track.contains(track.ownerDocument.activeElement);
            const reanchor = !anchor || Math.abs(diffIsoDays(anchor, selected)) > REANCHOR_AT;
            if (reanchor) anchor = selected;
            const scrolled = track.scrollLeft;
            shown = { key, selected };
            renderDays({ selected, today: todayDate, locale, marks, labels });
            monthText.textContent = formatMonthName(selected, locale, todayDate);
            month.setAttribute('aria-label', labels.pickDate);
            today.textContent = labels.today;
            calendar.textContent = labels.calendar;
            today.hidden = selected === todayDate;
            // Only a new selected day moves the strip; new marks leave it where the user scrolled it.
            if (selected !== previous || reanchor) centre(selected, Boolean(previous) && !reanchor);
            else track.scrollLeft = scrolled;
            if (hadFocus) itemOf(selected)?.focus();
        },
        /** Puts the selected day back in the middle, e.g. after the screen is attached again. */
        recentre() {
            if (shown) centre(shown.selected);
        },
        /** Puts the pet on the ruler's top line, or with null takes it away (the user turned Pisi off). */
        setPet(pet) {
            element.querySelector('.pisi-pet')?.remove();
            if (pet) element.prepend(pet);
        },
        destroy() {
            resize?.disconnect();
            if (slide !== null) View.cancelAnimationFrame(slide);
        }
    };
}
