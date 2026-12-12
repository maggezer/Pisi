// The tags sheet of a task (docs/task-plan.md G6), opened from the "Etiketler"
// row of the detail sheet. It is built once for a task and updated in place,
// so a tag being typed survives the redraws that follow every save. A tag is
// added from the line or from the suggestions (the tags of other tasks) and
// taken off with its own button; each change writes tasks.json at once.

import { renderButton, renderIconButton } from '../../ui/button.mjs';
import { h } from '../../ui/dom.mjs';
import { icon } from '../../ui/icons.mjs';
import { renderSheet } from '../../ui/overlay.mjs';
import { normalizePisiTaskTags } from '../../../../shared/task-model.mjs';

/**
 * `onAdd(text)` resolves with `{ error }` when the text cannot be a tag
 * (`invalid`, `limit`), else with anything; `onRemove(tag)` takes a tag off.
 */
export function createTaskTagsSheet({ t, task: firstTask, onClose, onAdd, onRemove }) {
    const input = h('input', {
        type: 'text',
        id: 'task-tags-input',
        class: 'pisi-task-detail-input pisi-task-tags-input',
        placeholder: t('task.tagAdd'),
        'aria-label': t('task.tagAdd'),
        'aria-describedby': 'task-tags-error',
        autocomplete: 'off',
        autocapitalize: 'none',
        enterkeyhint: 'done',
        dataset: { taskInput: 'tag' }
    });
    const error = h('p', { class: 'pisi-field-error pisi-task-tags-error', id: 'task-tags-error', role: 'alert', hidden: true });
    const submit = renderButton({ label: t('task.tagAddSubmit'), variant: 'text', dataset: { action: 'add-tag' } });
    submit.type = 'submit';
    const form = h('form', { class: 'pisi-task-tags-form', novalidate: true }, input, submit);
    const list = h('ul', { class: 'pisi-task-tags', 'aria-label': t('task.tags') });
    const empty = h('p', { class: 'pisi-task-tags-empty', dataset: { tags: 'empty' } }, t('task.noTags'));
    const suggestions = h('div', { class: 'pisi-task-tags-suggestions', role: 'group', 'aria-label': t('task.tagSuggestions') });
    const suggestionsTitle = h('h3', { class: 'pisi-task-tags-heading' }, t('task.tagSuggestions'));

    function showError(code) {
        error.textContent = code ? t(code === 'limit' ? 'task.tagLimit' : 'task.tagInvalid') : '';
        error.hidden = !code;
        input.setAttribute('aria-invalid', code ? 'true' : 'false');
    }

    async function add(text) {
        if (!String(text).trim()) return;
        const result = await onAdd(text);
        showError(result?.error ?? null);
        if (!result?.error) input.value = '';
    }

    input.addEventListener('input', () => showError(null));
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        void add(input.value);
    });

    const element = renderSheet({
        id: 'task-tags',
        title: t('task.tags'),
        closeLabel: t('action.close'),
        onClose,
        children: [list, empty, form, error, suggestionsTitle, suggestions]
    });

    return {
        element,
        taskId: firstTask.id,

        /** Shows the task's tags now and `offered`, the tags it may take. */
        update({ task, offered = [] }) {
            const tags = normalizePisiTaskTags(task.tags);
            list.replaceChildren(
                ...tags.map((tag) =>
                    h(
                        'li',
                        { class: 'pisi-task-tags-item', dataset: { taskTag: tag } },
                        h('span', { class: 'pisi-task-tags-name' }, `#${tag}`),
                        renderIconButton({
                            icon: 'close',
                            label: t('task.tagRemove', { tag }),
                            dataset: { action: 'remove-tag' },
                            onClick: () => onRemove(tag)
                        })
                    )
                )
            );
            list.hidden = !tags.length;
            empty.hidden = Boolean(tags.length);
            suggestions.replaceChildren(
                ...offered.map((tag) =>
                    h(
                        'button',
                        {
                            type: 'button',
                            class: 'pisi-task-tags-suggestion',
                            'aria-label': t('task.tagAddNamed', { tag }),
                            dataset: { tagSuggestion: tag },
                            onClick: () => void add(tag)
                        },
                        icon('plus'),
                        `#${tag}`
                    )
                )
            );
            suggestions.hidden = !offered.length;
            suggestionsTitle.hidden = !offered.length;
        }
    };
}
