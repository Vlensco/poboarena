import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cmsThemeCss, DEFAULT_CMS, sanitizeCms } from './cms.ts';

test('empty or garbage input gives the defaults', () => {
  assert.deepEqual(sanitizeCms(null), DEFAULT_CMS);
  assert.deepEqual(sanitizeCms('x'), DEFAULT_CMS);
  assert.deepEqual(sanitizeCms({ theme: 5, nav: [] }), DEFAULT_CMS);
});

test('unsafe links and images are dropped', () => {
  const c = sanitizeCms({
    nav: {
      menu: [
        { label: 'Bad', url: 'javascript:alert(1)' },
        { label: 'Proto', url: '//evil.com' },
        { label: 'Slash', url: '/\\evil.com' },
        { label: 'Ok', url: 'https://wa.me/62812' },
        { label: '', url: 'https://x.com' },
        { label: 'Community', url: '#community' },
      ],
    },
    theme: { logoLight: 'javascript:x', logoDark: '/api/photos/banners/a.webp', accent: 'red;}body{x' },
    home: { blocks: [{ id: 'a', type: 'image', imageUrl: 'https://x.com/a.png") ;x', buttonUrl: 'data:text/html,x' }] },
  });
  assert.deepEqual(c.nav.menu.map(m => m.label), ['Ok', 'Community']);
  assert.equal(c.theme.logoLight, DEFAULT_CMS.theme.logoLight);
  assert.equal(c.theme.logoDark, '/api/photos/banners/a.webp');
  assert.equal(c.theme.accent, DEFAULT_CMS.theme.accent);
  const img = c.home.blocks.find(b => b.id === 'a')!;
  assert.equal(img.imageUrl, '');
  assert.equal(img.buttonUrl, '');
});

test('event carousel block always exists exactly once', () => {
  const c = sanitizeCms({ home: { blocks: [{ id: 't', type: 'text' }, { id: 'x', type: 'events' }, { id: 'y', type: 'events' }] } });
  assert.deepEqual(c.home.blocks.map(b => b.type), ['text', 'events']);
  assert.equal(sanitizeCms({ home: { blocks: [] } }).home.blocks[0].type, 'events');
});

test('copy overrides keep only known keys and non-empty values', () => {
  const c = sanitizeCms({ copy: { id: { navEvents: 'Jadwal', notAKey: 'x', navArchive: '  ' }, en: { navEvents: 5 } } });
  assert.deepEqual(c.copy, { id: { navEvents: 'Jadwal' }, en: {} });
});

test('theme css only when colors change, and only with strict hex values', () => {
  assert.equal(cmsThemeCss(DEFAULT_CMS.theme), '');
  const css = cmsThemeCss(sanitizeCms({ theme: { accent: '#1D4ED8' } }).theme);
  assert.match(css, /--pobo-accent:#1d4ed8;/);
  assert.doesNotMatch(css, /[<>]/);
});
