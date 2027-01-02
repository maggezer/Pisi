import { describe, expect, it } from 'vitest';
import { renderDoubleRule, renderBadem } from '../src/ui/ornaments.mjs';
import { renderBottomNav } from '../src/ui/shell.mjs';

describe('tezhip süsleri (docs/design-plan.md §3.1)', () => {
    it('çift cetvel süstür: ekran okuyucudan gizlidir, metni yoktur', () => {
        const rule = renderDoubleRule();
        expect(rule.className).toBe('pisi-rule-double');
        expect(rule.getAttribute('aria-hidden')).toBe('true');
        expect(rule.textContent).toBe('');
        expect(renderDoubleRule({ className: 'pisi-tabs-rule' }).className).toBe('pisi-rule-double pisi-tabs-rule');
    });

    it('badem iki boyutta SVG olarak çizilir ve ekran okuyucudan gizlidir', () => {
        for (const size of ['sm', 'md']) {
            const badem = renderBadem({ size });
            expect(badem.namespaceURI).toBe('http://www.w3.org/2000/svg');
            expect(badem.getAttribute('class')).toBe(`pisi-badem pisi-badem-${size}`);
            expect(badem.getAttribute('aria-hidden')).toBe('true');
            expect(badem.getAttribute('focusable')).toBe('false');
            expect(badem.querySelectorAll('path')).toHaveLength(1);
            expect(badem.textContent).toBe('');
        }
        expect(() => renderBadem({ size: 'lg' })).toThrow();
    });

    it('alt menü: üstünde çift cetvel; her sekmenin bademi var, etkin olanı aria-current ile söylenir', () => {
        const items = [
            { id: 'pisi', icon: 'pisi', label: 'Pisi' },
            { id: 'tasks', icon: 'tasks', label: 'Görevler' }
        ];
        const nav = renderBottomNav({ label: 'Ana menü', items, active: 'tasks', onSelect: () => {} });
        expect(nav.firstElementChild.className).toBe('pisi-rule-double pisi-tabs-rule');
        const tabs = [...nav.querySelectorAll('.pisi-tab')];
        expect(tabs.map((tab) => tab.querySelectorAll('.pisi-badem-sm').length)).toEqual([1, 1]);
        // The icon stays the tab's first SVG; the almond is drawn after the label.
        expect(tabs.map((tab) => tab.querySelector('svg').dataset.icon)).toEqual(['pisi', 'tasks']);
        expect(tabs.map((tab) => tab.getAttribute('aria-label'))).toEqual(['Pisi', 'Görevler']);
        expect(tabs.map((tab) => tab.getAttribute('aria-current'))).toEqual([null, 'page']);
    });
});
