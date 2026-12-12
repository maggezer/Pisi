// The formatting bar of the note editor (docs/mobile-plan.md M7, G10): bold,
// italic, heading, bulleted list, numbered list, quote, code, a list item's
// level out and in (shown only in a bulleted list, pisi-error §5f), and "task", which turns the
// block into a task (docs/task-plan.md G8; not in a diary, whose tasks live in
// its task section). It sits at the bottom of the
// note screen, which is right above the keyboard while one is open. The
// buttons are SVG icons with a 48 dp touch area; pressing one does not take
// the focus (and with it the keyboard and the selection) away from the text.

import { h } from '../../ui/dom.mjs';
import { icon } from '../../ui/icons.mjs';

const BUTTONS = Object.freeze([
    { id: 'bold', icon: 'bold' },
    { id: 'italic', icon: 'italic' },
    { id: 'heading', icon: 'heading' },
    { id: 'bullet', icon: 'list-bullet' },
    { id: 'number', icon: 'list-number' },
    { id: 'quote', icon: 'quote' },
    { id: 'code', icon: 'code' },
    { id: 'outdent', icon: 'outdent' },
    { id: 'indent', icon: 'indent' },
    { id: 'task', icon: 'tasks' }
]);

// Buttons that do something rather than show a state.
const PLAIN = new Set(['task', 'indent', 'outdent']);

/** `onCommand(id)` runs a button; `update(state)` takes the editor's `getState()`. Without `withTask` there is no task button. */
export function createNoteToolbar({ t, onCommand, withTask = true }) {
    const buttons = Object.fromEntries(
        BUTTONS.filter((button) => withTask || button.id !== 'task').map((button) => {
            const element = h(
                'button',
                {
                    type: 'button',
                    class: 'pisi-note-tool',
                    'aria-label': t(`note.tool.${button.id}`),
                    'aria-pressed': PLAIN.has(button.id) ? null : 'false',
                    dataset: { tool: button.id }
                },
                icon(button.icon),
                button.id === 'heading' ? h('span', { class: 'pisi-note-tool-level', 'aria-hidden': 'true' }) : null
            );
            // The press must not move the focus out of the block being edited.
            element.addEventListener('pointerdown', (event) => event.preventDefault());
            element.addEventListener('mousedown', (event) => event.preventDefault());
            element.addEventListener('click', () => onCommand(button.id));
            return [button.id, element];
        })
    );
    const element = h('div', { class: 'pisi-note-toolbar', role: 'toolbar', 'aria-label': t('note.toolbar'), hidden: true }, Object.values(buttons));

    return {
        element,
        update(state) {
            element.hidden = !state;
            if (!state) return;
            const level = /^heading([1-5])$/.exec(state.type)?.[1] ?? '';
            const pressed = {
                bold: state.bold,
                italic: state.italic,
                heading: Boolean(level),
                bullet: state.type === 'bullet',
                number: state.type === 'number',
                quote: state.type === 'quote',
                code: state.type === 'code'
            };
            for (const [id, button] of Object.entries(buttons)) if (!PLAIN.has(id)) button.setAttribute('aria-pressed', pressed[id] ? 'true' : 'false');
            buttons.bold.disabled = !state.canBold;
            buttons.italic.disabled = state.canItalic === false;
            // The level buttons belong to a bulleted list; elsewhere they are not there at all.
            buttons.indent.hidden = buttons.outdent.hidden = state.type !== 'bullet';
            buttons.indent.disabled = !state.canIndent;
            buttons.outdent.disabled = !state.canOutdent;
            buttons.heading.querySelector('.pisi-note-tool-level').textContent = level;
            buttons.heading.setAttribute('aria-label', level ? t('note.tool.headingLevel', { level }) : t('note.tool.heading'));
        }
    };
}
