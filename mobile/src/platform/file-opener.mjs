// Opens a note's file attachment in the phone's default app (docs/sync-plan.md
// S6 step 4): the repo's own plugin (android/…/PisiFilesPlugin.java) copies the
// file under its block name to the cache and hands it over through the app's
// FileProvider. A web link of a note (pisi-error §5f) opens in the phone's
// browser through the same plugin; only http, https and mailto links do. In a
// browser (vite dev, E2E) nothing opens: the requests are kept in `opened` and
// `openedUrls`, so tests can see them.

import { Capacitor, registerPlugin } from '@capacitor/core';
import { PISI_PROJECT_ROOT } from './capacitor-fs-driver.mjs';

const PisiFiles = registerPlugin('PisiFiles');
const CODES = new Set(['NOT_FOUND', 'BLOCKED', 'NO_APP', 'OPEN_FAILED']);
const WEB_SCHEMES = new Set(['http:', 'https:', 'mailto:']);

/** The link as an absolute http(s) or mailto URL, or null for anything else (a `javascript:` link, a relative one). */
export function getPisiWebLinkUrl(href) {
    try {
        const url = new URL(String(href ?? '').trim());
        return WEB_SCHEMES.has(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

/**
 * `{ open({ key, name }) → { ok, code }, openUrl(url) → { ok, code } }`; `key` is the
 * attachment's project key, `url` a link's `href`.
 */
export function createFileOpener({ native = Capacitor.isNativePlatform() } = {}) {
    if (native) {
        return {
            async open({ key, name }) {
                try {
                    await PisiFiles.openFile({ path: `${PISI_PROJECT_ROOT}/${key}`, name: String(name || '') });
                    return { ok: true, code: null };
                } catch (error) {
                    return { ok: false, code: CODES.has(error?.code) ? error.code : 'OPEN_FAILED' };
                }
            },
            async openUrl(href) {
                const url = getPisiWebLinkUrl(href);
                if (!url) return { ok: false, code: 'BLOCKED' };
                try {
                    await PisiFiles.openUrl({ url });
                    return { ok: true, code: null };
                } catch (error) {
                    return { ok: false, code: CODES.has(error?.code) ? error.code : 'OPEN_FAILED' };
                }
            }
        };
    }
    const opened = [];
    const openedUrls = [];
    return {
        opened,
        openedUrls,
        async open({ key, name }) {
            opened.push({ key, name: String(name || '') });
            return { ok: true, code: null };
        },
        async openUrl(href) {
            const url = getPisiWebLinkUrl(href);
            if (!url) return { ok: false, code: 'BLOCKED' };
            openedUrls.push(url);
            return { ok: true, code: null };
        }
    };
}
