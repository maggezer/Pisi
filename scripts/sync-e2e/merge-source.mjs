// The project scenario 23 of scripts/sync-e2e-matrix.mjs adds to the synced desktop
// (docs/project-merge-plan.md PB4). Its ids are its own, so the merge takes it (BV5):
//   - the generator the measurements use (scripts/generate-project-fixture.mjs) writes
//     two maps whose notes lie in their nd_ folders, related as a hierarchy that the maps
//     draw, two notes with an image in their sidecar, eight version 2 tasks due on `today`
//     (in notes and in today's diary, one repeating) and the diaries of today and of the
//     day before, each with its task section;
//   - the mobile data layer, whose bytes the desktop accepts (tests/mobile-desktop-compat),
//     adds a line to today's diary and a task due `tomorrow` with a reminder at 10:00, so
//     both devices plan it (§3.3); tomorrow's diary is made with its task section.
// Today and tomorrow have a diary on the desktop too: those two days are merged (§3.4).

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { generatePisiProjectFixture } from '../generate-project-fixture.mjs';

// Loaded by path, as in scripts/electron-project-merge-e2e.mjs: the mobile package has its own checks.
const mobileData = (file) => import(pathToFileURL(path.resolve(import.meta.dirname, '..', '..', 'mobile', 'src', 'data', file)).href);

export const MERGE_SOURCE_DIARY_TEXT = 'Eklenen projenin günlüğü S23';
export const MERGE_SOURCE_REMINDER_TITLE = 'Eklenen projenin hatırlatması S23';

/**
 * Writes the source project into `folder` and returns what the scenario checks:
 * `{ taskIds, reminderTaskId, notes, maps, images, diaries }`, keys relative to the source.
 * @param {string} folder
 * @param {{ today: string, tomorrow: string }} days
 */
export async function makeMergeSource(folder, { today, tomorrow }) {
    await fs.mkdir(folder, { recursive: true });
    const generated = await generatePisiProjectFixture(folder, {
        notes: 8,
        perMap: 4,
        relationships: true,
        tasks: 8,
        taskModel: 2,
        diaryDays: 2,
        images: 2,
        imageBytes: 6 * 1024,
        today
    });
    const { createNodeFsDriver } = await mobileData('drivers/node-fs-driver.mjs');
    const { createProject } = await mobileData('project-repo.mjs');
    const project = createProject({ driver: createNodeFsDriver(folder), now: () => new Date(), makeUuid: () => crypto.randomUUID() });
    await project.open();
    const diary = await project.diary.read(today);
    await project.diary.setText(today, `${diary.text}\n\n${MERGE_SOURCE_DIARY_TEXT}`);
    const reminder = await project.tasks.create(
        { title: MERGE_SOURCE_REMINDER_TITLE, dueDate: tomorrow, reminderAt: `${tomorrow}T10:00` },
        { diaryDate: today }
    );
    if (!reminder.ok) throw new Error(`Kaynak projenin hatırlatmalı görevi yazılamadı: ${JSON.stringify(reminder)}`);
    await project.flush();

    const keys = [];
    const walk = async (relative) => {
        for (const entry of await fs.readdir(path.join(folder, relative), { withFileTypes: true })) {
            const key = relative ? `${relative}/${entry.name}` : entry.name;
            if (entry.isDirectory()) await walk(key);
            else keys.push(key);
        }
    };
    await walk('');
    const tasks = JSON.parse(await fs.readFile(path.join(folder, '.pisi', 'tasks.json'), 'utf8')).tasks;
    return {
        generated,
        taskIds: tasks.map((task) => task.id),
        reminderTaskId: reminder.task.id,
        notes: keys.filter((key) => key.endsWith('.node') && !key.startsWith('diary/')),
        maps: keys.filter((key) => key.endsWith('.map')),
        images: keys.filter((key) => /\/image\/[0-9a-f]{64}\.png$/.test(key)),
        diaries: keys.filter((key) => /^diary\/\d{4}-\d{2}-\d{2}\.node$/.test(key))
    };
}
