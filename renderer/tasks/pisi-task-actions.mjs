import { registerModule } from '../core/module-registry.mjs';
import { makePisiTaskBlockHtml } from '../../shared/task-blocks.mjs';
import { getPisiTaskStateOnDay } from '../../shared/task-diary.mjs';
import { getPisiTaskLatestCompletion, getPisiTodayIsoDate } from '../../shared/task-model.mjs';
import { dispatchPisiTaskChangeInput } from './pisi-task-view.mjs';

// Task commands from the renderer (docs/task-plan.md §3.4, GV9). Every change
// goes to the main-process task service (task.*.v1). The open note and the
// open note window are named in `openPaths`: the service does not write them
// and hands the change back (`deferred`); it is made here, in the editor, and
// saved through the editor's own save path.

const pisiTaskActionState = { lastNote: null };

function pisiTaskTranslate(value) {
    return window.pisiT?.(value) ?? String(value ?? '');
}

function normalizePisiTaskPath(value) {
    const text = String(value || '').replace(/[\\/]+/g, '/');
    return window.pisiEnvironment?.platform === 'linux' ? text : text.toLowerCase();
}

function samePisiTaskPath(left, right) {
    return Boolean(left) && Boolean(right) && normalizePisiTaskPath(left) === normalizePisiTaskPath(right);
}

/** The open documents: the center note and the note window, as `{ path, editor, node }`. */
function getPisiOpenTaskDocuments() {
    const documents = [];
    const center = window.activeCenterNode;
    const centerEditor = window.getCenterNodeEditorElements?.()?.contentEditor || document.getElementById('center-node-editor-content');
    if (center?.path && centerEditor) documents.push({ path: center.path, editor: centerEditor, node: center, kind: 'center' });
    const modal = window.activeModalNode;
    const modalEditor = document.getElementById('node-modal-content');
    if (modal?.path && modalEditor) documents.push({ path: modal.path, editor: modalEditor, node: modal, kind: 'modal' });
    return documents;
}

function getPisiOpenDocumentPaths() {
    return getPisiOpenTaskDocuments().map((item) => item.path);
}

function findPisiOpenTaskDocument(filePath) {
    return getPisiOpenTaskDocuments().find((item) => samePisiTaskPath(item.path, filePath)) || null;
}

function getPisiNoteDiaryDate(node) {
    const date = node?.metadata?.diaryDate || node?.item?.metadata?.diaryDate || null;
    return /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? date : null;
}

/** The open note the user worked in last (center editor or note window), for Quick Add (§1.4). */
function getPisiLastFocusedNote() {
    const last = pisiTaskActionState.lastNote;
    const open = getPisiOpenTaskDocuments();
    const match = last ? open.find((item) => samePisiTaskPath(item.path, last.path)) : null;
    const chosen = match || open.find((item) => item.kind === 'modal') || open[0] || null;
    if (!chosen) return null;
    const metadata = chosen.node?.metadata || chosen.node?.item?.metadata || {};
    return {
        path: chosen.path,
        noteId: metadata.id || null,
        title: metadata.title || chosen.node?.item?.displayName || '',
        diaryDate: getPisiNoteDiaryDate(chosen.node),
        editor: chosen.editor
    };
}

function trackPisiFocusedNote(event) {
    const editor = event.target?.closest?.('#center-node-editor-content, #node-modal-content');
    if (!editor) return;
    const document = getPisiOpenTaskDocuments().find((item) => item.editor === editor);
    if (document) pisiTaskActionState.lastNote = { path: document.path };
}

/** The path of the note with this id: an open note first, then the Explorer tree, then the search index's documents (§3.5). */
async function resolvePisiNotePath(noteId) {
    if (!noteId) return null;
    for (const item of getPisiOpenTaskDocuments()) {
        if ((item.node?.metadata?.id || item.node?.item?.metadata?.id) === noteId) return item.path;
    }
    const treeNode = document.querySelector(`.tree-node[data-pisi-id="${CSS.escape(noteId)}"]`);
    if (treeNode?.dataset.path && /\.node$/i.test(treeNode.dataset.path)) return treeNode.dataset.path;
    const index = await window.ensurePisiSearchIndex?.();
    if (index?.documents instanceof Map) {
        for (const record of index.documents.values()) {
            if (record?.metadata?.id === noteId) return record.path;
        }
    }
    return null;
}

// ---- Deferred changes of open documents (GV9) -------------------------------------

function notifyPisiEditorOfTaskChange(editor) {
    dispatchPisiTaskChangeInput(editor);
}

function insertPisiTaskBlockIntoEditor(editor, change) {
    if (editor.querySelector(`.pisi-task-block[data-pisi-task-id="${CSS.escape(change.taskId)}"]`)) return false;
    const template = document.createElement('template');
    template.innerHTML = makePisiTaskBlockHtml({ blockId: change.blockId, taskId: change.taskId });
    const block = template.content.firstElementChild;
    const anchor = change.afterBlockId ? editor.querySelector(`:scope > [data-pisi-block-id="${CSS.escape(change.afterBlockId)}"]`) : null;
    const section = editor.querySelector(':scope > .pisi-diary-tasks');
    if (anchor) anchor.after(block);
    else if (section) section.before(block);
    else editor.appendChild(block);
    window.drawPisiTaskBlock?.(block);
    return true;
}

/** The block stays where it is and names another task (an Integrity repair of a double reference). */
function retagPisiTaskBlockInEditor(editor, change) {
    const block = editor.querySelector(`.pisi-task-block[data-pisi-task-id="${CSS.escape(change.taskId)}"]`);
    if (!block || !change.newTaskId) return false;
    block.dataset.pisiTaskId = change.newTaskId;
    window.drawPisiTaskBlock?.(block);
    return true;
}

function removePisiTaskBlockFromEditor(editor, change) {
    const blocks = editor.querySelectorAll(`.pisi-task-block[data-pisi-task-id="${CSS.escape(change.taskId)}"]`);
    blocks.forEach((block) => block.remove());
    return blocks.length > 0;
}

/**
 * Makes in the open editors what the service left to them and saves them at
 * once through the editor's save path: the note on disk has the block before
 * the user can delete it again (a block the file never had would leave its
 * task without a place in a note).
 */
async function applyPisiTaskDeferred(deferred, { save = true } = {}) {
    if (!deferred) return;
    const touched = new Set();
    for (const change of Array.isArray(deferred.notes) ? deferred.notes : []) {
        const open = findPisiOpenTaskDocument(change.notePath);
        if (!open) continue;
        const apply = { insert: insertPisiTaskBlockIntoEditor, retag: retagPisiTaskBlockInEditor }[change.op] || removePisiTaskBlockFromEditor;
        const changed = apply(open.editor, change);
        if (changed) touched.add(open.editor);
    }
    for (const day of Array.isArray(deferred.diaryDays) ? deferred.diaryDays : []) {
        for (const open of getPisiOpenTaskDocuments()) {
            if (getPisiNoteDiaryDate(open.node) !== day) continue;
            if (window.syncPisiDiaryTaskSectionIn?.(open.editor, day)) touched.add(open.editor);
        }
    }
    for (const editor of touched) notifyPisiEditorOfTaskChange(editor);
    // A note save hands its changes of the other open documents back here; they are saved by their own autosave then.
    if (touched.size && save) await window.flushPisiPendingSaves?.();
}

// ---- Commands ----------------------------------------------------------------------

/**
 * Runs a task command for the open project; reports a failure to the user.
 * The returned records go into the task store at once. `beforeDeferred(result)`
 * runs before the changes left to the open editors are made (an editor that
 * drew a block for the new task names it there first).
 */
async function runPisiTaskCommand(name, payload = {}, { quiet = false, beforeDeferred = null } = {}) {
    const projectFolder = window.currentProjectFolder;
    if (!projectFolder) return { ok: false, code: 'NO_PROJECT', error: pisiTaskTranslate('Açık proje yok.') };
    let result;
    try {
        result = await window.pisiDomain.command(name, { ...payload, projectFolder, openPaths: getPisiOpenDocumentPaths() });
    } catch (error) {
        result = { ok: false, error: error?.message || String(error) };
    }
    if (!result?.ok) {
        if (!quiet) window.pisiNotifyError?.(describePisiTaskError(result));
        return result || { ok: false };
    }
    const records = [result.task, ...(Array.isArray(result.tasks) ? result.tasks : [])].filter((task) => task?.id);
    window.rememberPisiTaskRecords?.({ tasks: records, removedIds: result.deleted && result.taskId ? [result.taskId] : [] });
    if (typeof beforeDeferred === 'function') beforeDeferred(result);
    await applyPisiTaskDeferred(result.deferred);
    return result;
}

function describePisiTaskError(result) {
    const messages = {
        TASK_STORE_READ_ONLY: 'Görevler okunamadı; görev deposu salt okunur.',
        TASK_COMPLETION_LOCKED: 'Bu tamamlama kilitli: görev daha sonra yeniden tamamlandı.',
        TASK_DEPENDENCY_CYCLE: 'Bu bağımlılık bir döngü oluşturur.',
        TASK_NOT_FOUND: 'Görev bulunamadı.',
        TASK_NOTE_MISSING: 'Görevin notu bulunamadı.'
    };
    const text = messages[result?.code] || result?.error || 'Görev değişikliği kaydedilemedi.';
    return pisiTaskTranslate(text);
}

/**
 * Ticks or unticks a task as it shows on `day` (the diary's day, or today):
 * an open task is completed (on that day when it is a past day); a task shown
 * done that day is taken back, which for a repeating task is only the latest
 * completion, or a missed day's (§3.2.3).
 */
async function togglePisiTaskCompletion(taskId, day = null) {
    const task = window.getPisiTask?.(taskId);
    if (!task) return { ok: false, code: 'TASK_NOT_FOUND' };
    const onDay = day ? getPisiTaskStateOnDay(task, day) : null;
    const shownDone = onDay ? onDay.state === 'done' || (onDay.state === 'dated' && onDay.status === 'done') : task.status === 'done';
    if (!shownDone) return runPisiTaskCommand('task.complete.v1', day ? { taskId, day } : { taskId });
    if (task.repeat !== 'none') {
        const entry = onDay?.state === 'done' ? (Array.isArray(task.completions) ? task.completions : []).find((item) => item.at === onDay.at) : null;
        const completion = entry || getPisiTaskLatestCompletion(task);
        if (!completion) return { ok: true, changed: false };
        return runPisiTaskCommand('task.reopen.v1', { taskId, completion });
    }
    return runPisiTaskCommand('task.reopen.v1', { taskId });
}

/**
 * Creates a task in `target` (`{ noteId, notePath }` or `{ diaryDate }`). For
 * an open note the block goes into the editor, after the block with the caret
 * when it is in that note.
 */
async function createPisiTaskInTarget(task, target) {
    const open = target?.notePath ? findPisiOpenTaskDocument(target.notePath) : null;
    const caretBlock = open ? window.getSelection?.()?.anchorNode?.parentElement?.closest?.('.pisi-editor-block') : null;
    const afterBlockId = caretBlock && caretBlock.parentElement === open?.editor ? caretBlock.dataset.pisiBlockId || null : null;
    return runPisiTaskCommand('task.create.v1', { task, target: { ...target, afterBlockId: target?.afterBlockId || afterBlockId } });
}

/**
 * Opens the place of a task: its note (the block is shown) or its day's diary
 * (docs/task-plan.md G5: by the task id, nothing guessed, nothing written). A
 * task whose place cannot be opened (a record without a place, or its note is
 * not found) opens its detail window instead.
 */
async function openPisiTaskLocation(taskId) {
    const task = window.getPisiTask?.(taskId);
    if (!task) return false;
    if (task.diaryDate || (!task.noteId && task.dueDate)) {
        await window.openPisiDiaryForDate?.(task.diaryDate || task.dueDate);
        return true;
    }
    const notePath = task.noteId ? await resolvePisiNotePath(task.noteId) : null;
    if (!notePath) {
        if (typeof window.openPisiTaskDetail === 'function') {
            await window.openPisiTaskDetail(task.id);
            return true;
        }
        window.pisiNotifyError?.(pisiTaskTranslate('Görevin notu bulunamadı.'));
        return false;
    }
    const fileName = notePath.split(/[\\/]/).pop();
    const opened = await window.openPisiFileTab?.({ name: fileName, fileName, fullPath: notePath, type: 'file', isFile: true, isDirectory: false });
    if (!opened) return false;
    for (let attempt = 0; attempt < 20; attempt += 1) {
        const block = findPisiOpenTaskDocument(notePath)?.editor?.querySelector(`.pisi-task-block[data-pisi-task-id="${CSS.escape(task.id)}"]`);
        if (block) {
            block.scrollIntoView({ block: 'center' });
            block.classList.add('pisi-task-block-flash');
            setTimeout(() => block.classList.remove('pisi-task-block-flash'), 1600);
            return true;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return true;
}

function getPisiTaskToday() {
    return getPisiTodayIsoDate(new Date());
}

// ---- The day rollover (§3.2.3) ------------------------------------------------------

const pisiTaskRolloverState = { running: null, again: false, day: null, timer: null };

/**
 * Brings the repeating tasks whose due day has passed to today
 * (task.rollover.v1). One run at a time; a call while one runs runs once more
 * after it. Runs when the project's tasks are listed, when the day changes,
 * when the window comes back on another day and after a sync turn changed
 * tasks. A run with nothing to do writes nothing in the project.
 */
async function rolloverPisiTasks() {
    if (!window.currentProjectFolder || !window.pisiDomain?.command) return null;
    if (pisiTaskRolloverState.running) {
        pisiTaskRolloverState.again = true;
        return pisiTaskRolloverState.running;
    }
    const running = (async () => {
        let result = null;
        do {
            pisiTaskRolloverState.again = false;
            pisiTaskRolloverState.day = getPisiTaskToday();
            result = await runPisiTaskCommand('task.rollover.v1', {}, { quiet: true });
        } while (pisiTaskRolloverState.again && window.currentProjectFolder);
        return result;
    })();
    pisiTaskRolloverState.running = running;
    try {
        return await running;
    } finally {
        pisiTaskRolloverState.running = null;
        schedulePisiTaskRollover();
    }
}

/** The next run at the start of the next local day (a sleeping computer catches up when its window comes back). */
function schedulePisiTaskRollover() {
    clearTimeout(pisiTaskRolloverState.timer);
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
    pisiTaskRolloverState.timer = setTimeout(() => void rolloverPisiTasks(), Math.max(1000, next.getTime() - now.getTime()));
}

function rolloverPisiTasksOnNewDay() {
    if (document.visibilityState === 'hidden' || pisiTaskRolloverState.day === getPisiTaskToday()) return;
    void rolloverPisiTasks();
}

document.addEventListener('pisi:task-store-updated', (event) => {
    const detail = event.detail || {};
    // The tasks of a project were listed (it was opened), or another device's changes came in.
    if ((detail.reset && window.currentProjectFolder && !window.isPisiTaskStoreReadOnly?.()) || detail.source === 'sync') void rolloverPisiTasks();
});
window.addEventListener('focus', rolloverPisiTasksOnNewDay);
document.addEventListener('visibilitychange', rolloverPisiTasksOnNewDay);
document.addEventListener('focusin', trackPisiFocusedNote, true);

const moduleApi = {
    getPisiOpenDocumentPaths,
    getPisiLastFocusedNote,
    resolvePisiNotePath,
    applyPisiTaskDeferred,
    runPisiTaskCommand,
    togglePisiTaskCompletion,
    createPisiTaskInTarget,
    openPisiTaskLocation,
    getPisiTaskToday,
    rolloverPisiTasks
};

registerModule('tasks.actions', moduleApi);

export { getPisiOpenDocumentPaths, runPisiTaskCommand, togglePisiTaskCompletion, createPisiTaskInTarget, openPisiTaskLocation };
