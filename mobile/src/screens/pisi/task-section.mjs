// The task part of the Pisi tab: the groups of the selected day (its diary
// section). A late task is not carried to today: it stays on its own day
// (docs/task-plan.md §3.2.3). The groups are drawn again whenever the tasks
// change; the "add task" line under them (ui/task-add.mjs) is built once, so
// what is being typed survives.

import { formatShortDay } from '../../ui/dates.mjs';
import { h } from '../../ui/dom.mjs';
import { icon } from '../../ui/icons.mjs';
import { renderTaskRow } from '../../ui/task-row.mjs';
import { normalizePisiTaskTags } from '../../../../shared/task-model.mjs';
import { getTaskTime } from './day-model.mjs';

const ROW_TAGS = 3;

/** The tag items of a row: the first three tags, then `+n` for the rest. */
function getTagMeta(task) {
    const tags = normalizePisiTaskTags(task.tags);
    const shown = tags.slice(0, ROW_TAGS).map((tag) => ({ kind: 'tag', text: `#${tag}` }));
    return tags.length > ROW_TAGS ? [...shown, { kind: 'tag', text: `+${tags.length - ROW_TAGS}` }] : shown;
}

/**
 * The meta line of a task row. `showDate`: the task's own day is shown (a
 * task living in a diary of another day). `placeTitle`: the
 * note the task lives in, when the row is not in that note. The task's tags
 * come last (docs/task-plan.md G6).
 */
export function getTaskRowMeta({ task, day }, { t, locale, today, showDate = false, placeTitle = null }) {
    const time = getTaskTime(task);
    return [
        showDate && day ? { kind: 'date', text: formatShortDay(day, locale, today) } : null,
        time ? { kind: 'time', text: time } : null,
        { kind: 'priority', level: task.priority, text: t(`priority.${task.priority}`) },
        task.repeat && task.repeat !== 'none' ? { kind: 'repeat', text: t(`repeat.${task.repeat}`) } : null,
        placeTitle ? { kind: 'source', text: placeTitle } : null,
        ...getTagMeta(task)
    ].filter(Boolean);
}

/** The checkbox name of a row: what it does, or why it is locked. */
export function getTaskCheckLabel(t, task, { done, locked = false }) {
    if (locked) return t('task.completionLocked', { title: task.title });
    return done ? t('task.reopen', { title: task.title }) : t('task.complete', { title: task.title });
}

/**
 * The groups: the day itself and the collapsed "Tamamlanan (n)". A checkbox
 * completes the task on the selected day (on a past day, the completion counts
 * there). `getPlaceTitle(task)` names the note a task lives in.
 */
export function renderTaskGroups({
    t,
    locale,
    groups,
    selectedDate,
    today,
    loaded,
    readOnly,
    completedOpen,
    getPlaceTitle = () => null,
    onToggle,
    onOpen,
    onToggleCompleted
}) {
    const row = (entry) => {
        const done = entry.state.state === 'done' || entry.task.status === 'done';
        const locked = Boolean(entry.state.locked);
        return renderTaskRow({
            id: entry.task.id,
            title: entry.task.title,
            done,
            locked,
            meta: getTaskRowMeta(entry, {
                t,
                locale,
                today,
                showDate: (entry.day ?? null) !== selectedDate,
                placeTitle: getPlaceTitle(entry.task)
            }),
            checkLabel: getTaskCheckLabel(t, entry.task, { done, locked }),
            onToggle: (id) => onToggle(id, selectedDate),
            onOpen
        });
    };
    const list = (entries) =>
        h(
            'ul',
            { class: 'pisi-task-list' },
            entries.map((entry) => h('li', { class: 'pisi-task-item' }, row(entry)))
        );
    const group = (id, title, entries) =>
        h(
            'div',
            { class: `pisi-task-group pisi-task-group-${id}`, role: 'group', 'aria-label': title, dataset: { group: id } },
            h('h3', { class: 'pisi-task-group-title' }, title, h('span', { class: 'pisi-task-group-count' }, entries.length)),
            list(entries)
        );

    const parts = [];
    if (readOnly) parts.push(h('p', { class: 'pisi-home-notice', role: 'alert', dataset: { tasks: 'read-only' } }, t('pisi.tasksReadOnly')));
    if (groups.day.length) parts.push(group('day', t('pisi.thisDay'), groups.day));
    else if (loaded && !readOnly) {
        parts.push(h('p', { class: 'pisi-home-empty', dataset: { tasks: 'empty' } }, selectedDate === today ? t('pisi.noTasksToday') : t('pisi.noTasks')));
    }
    if (groups.done.length) {
        const title = t('pisi.completed', { count: groups.done.length });
        parts.push(
            h(
                'div',
                { class: 'pisi-task-group pisi-task-group-done', dataset: { group: 'done' } },
                h(
                    'button',
                    {
                        type: 'button',
                        class: 'pisi-task-group-toggle',
                        'aria-expanded': completedOpen ? 'true' : 'false',
                        dataset: { action: 'toggle-completed' },
                        onClick: onToggleCompleted
                    },
                    icon('chevron-down'),
                    title
                ),
                completedOpen ? list(groups.done) : null
            )
        );
    }
    return h('div', { class: 'pisi-task-groups', 'aria-busy': loaded ? 'false' : 'true' }, parts);
}
