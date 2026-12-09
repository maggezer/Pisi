// Settings (docs/mobile-plan.md M10): theme, language and Pisi in the corner
// (docs/design-plan.md TM4), what is in the
// project and whether every file could be read, sync with the desktop
// (docs/sync-plan.md S5, sync-section.mjs), task reminders
// (reminders-section.mjs), the app version and, in debug builds, the
// developer section.

import { h } from '../../ui/dom.mjs';
import { renderList, renderListRow } from '../../ui/list.mjs';
import { renderRemindersSection } from './reminders-section.mjs';
import { renderSyncSection } from './sync-section.mjs';

/** The version line: `0.1.0`, or `0.1.0 (42)` when the build carries the APK's version code; a dash when unknown. */
export function formatAppVersion(version) {
    const name = String(version?.name ?? '').trim();
    const code = String(version?.build ?? '').trim();
    if (!name) return '—';
    return code ? `${name} (${code})` : name;
}

function renderProjectSection({ t, project }) {
    const counted = Boolean(project.counts);
    const count = (id) => renderListRow({ title: t(`project.${id}`), value: counted ? String(project.counts[id]) : '…', dataset: { project: id } });
    // The project folder has no name of its own on disk; the first project is shown under this name.
    const name = renderListRow({ title: t('project.name'), value: t('project.defaultName'), dataset: { project: 'name' } });
    const unreadable = project.readOnlyFiles.length;
    const integrity = renderListRow({
        title: t('project.integrity'),
        value: !counted ? '…' : unreadable ? t('project.readOnlyCount', { count: unreadable }) : t('project.healthy'),
        dataset: { project: 'integrity', state: !counted ? 'checking' : unreadable ? 'read-only' : 'healthy' }
    });
    // Projects set aside at the first pairing (docs/sync-plan.md S6 step 3); they are kept, never opened again here.
    const aside = (project.aside || []).map((folder) => renderListRow({ title: t('project.aside'), value: folder, dataset: { project: 'aside' } }));
    const sections = [
        h('h2', { class: 'pisi-section-title' }, t('settings.project')),
        renderList({ label: t('settings.project'), rows: [name, count('tasks'), count('notes'), count('diary'), count('maps'), integrity, ...aside] })
    ];
    if (unreadable) {
        sections.push(
            h('p', { class: 'pisi-notice', role: 'alert', dataset: { project: 'read-only' } }, t('project.readOnlyNotice', { count: unreadable })),
            renderList({
                label: t('project.readOnlyFiles'),
                rows: project.readOnlyFiles.map((key) => renderListRow({ title: key, meta: t('project.readOnly') }))
            })
        );
    }
    return sections;
}

function renderAboutSection({ t, version }) {
    return [
        h('h2', { class: 'pisi-section-title' }, t('settings.about')),
        renderList({
            label: t('settings.about'),
            rows: [renderListRow({ title: t('settings.version'), value: formatAppVersion(version), dataset: { about: 'version' } })]
        })
    ];
}

function renderDeveloperSection({ t, onLoadSample, onLoadSampleMap }) {
    const rows = [
        onLoadSample
            ? renderListRow({
                  title: t('developer.loadSample'),
                  meta: t('developer.loadSampleNote'),
                  dataset: { developer: 'load-sample' },
                  onClick: onLoadSample
              })
            : null,
        onLoadSampleMap
            ? renderListRow({
                  title: t('developer.loadSampleMap'),
                  meta: t('developer.loadSampleMapNote'),
                  dataset: { developer: 'load-sample-map' },
                  onClick: onLoadSampleMap
              })
            : null
    ].filter(Boolean);
    return [h('h2', { class: 'pisi-section-title' }, t('settings.developer')), renderList({ label: t('settings.developer'), rows })];
}

export function renderSettingsScreen({
    t,
    themePreference,
    language,
    petEnabled = true,
    openOverlay,
    version = null,
    project = null,
    developer = false,
    onLoadSample = null,
    onLoadSampleMap = null,
    locale = 'tr-TR',
    sync = null,
    reminders = null
}) {
    const row = (id, value) => renderListRow({ title: t(`settings.${id}`), value, chevron: true, dataset: { setting: id }, onClick: () => openOverlay(id) });
    const sections = [
        renderList({
            label: t('screen.settings'),
            rows: [
                row('theme', t(`theme.${themePreference}`)),
                row('language', t(`language.${language}`)),
                row('pet', t(petEnabled ? 'settings.on' : 'settings.off'))
            ]
        })
    ];
    if (project) sections.push(...renderProjectSection({ t, project }));
    if (sync) sections.push(...renderSyncSection({ t, locale, ...sync }));
    if (reminders) sections.push(...renderRemindersSection({ t, locale, ...reminders }));
    sections.push(...renderAboutSection({ t, version }));
    if (developer && project) sections.push(...renderDeveloperSection({ t, onLoadSample, onLoadSampleMap }));
    return h('section', { class: 'pisi-screen', dataset: { screen: 'settings' } }, sections);
}
