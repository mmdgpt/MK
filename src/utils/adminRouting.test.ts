import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_PANEL_URL,
  getPublicInvitationUrl,
  isAdminAccessLocation,
  PUBLIC_CARD_URL,
} from './adminRouting';
import {
  mergeInvitationWithDefaults,
  parseGoogleMapsCoordinates,
  resolveNavigationButtons,
  sanitizeInvitationForFirestore,
  sanitizeNavigationUrl,
  sanitizeTextLayout,
} from './invitationSanitizer';
import { WEDDING_CONFIG } from '../data/weddingConfig';

describe('isAdminAccessLocation', () => {
  it('returns false for public invitation domain and root path', () => {
    assert.equal(
      isAdminAccessLocation({ hostname: 'mkpostal.ir', pathname: '/' }),
      false
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'www.mkpostal.ir', pathname: '/index.html' }),
      false
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'localhost', pathname: '/' }),
      false
    );
  });

  it('matches dedicated admin subdomains for mkpostal.ir and general hosts', () => {
    assert.equal(
      isAdminAccessLocation({ hostname: 'admin.mkpostal.ir', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'www.admin.mkpostal.ir', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'mk-admin.mkpostal.ir', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'panel.mkpostal.ir', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'manage.mkpostal.ir', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'admin.localhost', pathname: '/' }),
      true
    );
  });

  it('matches hidden direct paths and hash route without false positives', () => {
    assert.equal(
      isAdminAccessLocation({ hostname: 'mkpostal.ir', pathname: '/mk-admin' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'mkpostal.ir', pathname: '/mk-admin/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'localhost', pathname: '/admin-panel' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'mkpostal.ir', pathname: '/', hash: '#/mk-admin' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'mkpostal.ir', pathname: '/mk-admin-other' }),
      false
    );
  });
});

describe('getPublicInvitationUrl', () => {
  it('strips admin subdomain prefixes cleanly', () => {
    assert.equal(
      getPublicInvitationUrl({
        protocol: 'https:',
        host: 'admin.mkpostal.ir',
        hostname: 'admin.mkpostal.ir',
      }),
      'https://mkpostal.ir/'
    );
    assert.equal(
      getPublicInvitationUrl({
        protocol: 'https:',
        host: 'www.admin.mkpostal.ir',
        hostname: 'www.admin.mkpostal.ir',
      }),
      'https://mkpostal.ir/'
    );
    assert.equal(
      getPublicInvitationUrl({
        protocol: 'http:',
        host: 'admin.localhost:3000',
        hostname: 'admin.localhost',
        port: '3000',
      }),
      'http://localhost:3000/'
    );
  });

  it('returns root URL on public hostname and exposes canonical mkpostal.ir URLs', () => {
    assert.equal(PUBLIC_CARD_URL, 'https://mkpostal.ir');
    assert.equal(ADMIN_PANEL_URL, 'https://mkpostal.ir/mk-admin');
    assert.equal(
      getPublicInvitationUrl({
        protocol: 'https:',
        host: 'mkpostal.ir',
        hostname: 'mkpostal.ir',
      }),
      'https://mkpostal.ir/'
    );
  });
});

describe('invitationSanitizer', () => {
  it('clamps numeric bounds, required fallbacks, and exact Firestore schema keys', () => {
    const mutated = structuredClone(WEDDING_CONFIG);
    mutated.title = '   ';
    mutated.autoFlipSeconds = 999;
    mutated.persianBack.coupleNames = '';
    mutated.englishFront.dateLines = ['1234567890123', '05', '26'];
    mutated.detailsModal.eventDurationHours = 200;
    mutated.detailsModal.coordinates = [120, -300];
    mutated.stamp.line1 = 'a'.repeat(80);

    const payload = sanitizeInvitationForFirestore(mutated, 'uid_owner_123');

    assert.equal(payload.title, WEDDING_CONFIG.title);
    assert.equal(payload.autoFlipSeconds, 60);
    assert.equal(payload.persianFront.coupleNames, WEDDING_CONFIG.persianBack.coupleNames);
    assert.equal(payload.englishBack.dateLines[0].length, 10);
    assert.equal(payload.detailsModal.eventDurationHours, 48);
    assert.deepEqual(payload.detailsModal.coordinates, [90, -180]);
    assert.equal(payload.stamp.line1.length, 40);
    assert.equal(payload.updatedBy, 'uid_owner_123');
    assert.deepEqual(Object.keys(payload).sort(), [
      'assets',
      'autoFlipSeconds',
      'detailsModal',
      'englishBack',
      'persianFront',
      'stamp',
      'textLayout',
      'theme',
      'title',
      'updatedBy',
    ]);
  });

  it('sanitizes theme hex colors, optional empty card backgrounds, and rejects unsafe asset URLs', () => {
    const mutated = structuredClone(WEDDING_CONFIG);
    mutated.theme.persianCardBg = ' #2E384A ';
    mutated.theme.modalAccent = 'not-a-color';
    mutated.assets.bridalLaceBg = 'javascript:alert(1)';
    mutated.assets.goldenWaxSeal = 'https://example.com/custom-seal.png';
    mutated.assets.callaLily = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
    mutated.assets.persianCardBgImage = '';
    mutated.assets.englishCardBgImage = 'https://example.com/back-card.jpg';

    const payload = sanitizeInvitationForFirestore(mutated, 'uid_owner_123');

    assert.equal(payload.theme.persianCardBg, '#2e384a');
    assert.equal(payload.theme.modalAccent, WEDDING_CONFIG.theme.modalAccent);
    assert.equal(payload.assets.bridalLaceBg, WEDDING_CONFIG.assets.bridalLaceBg);
    assert.equal(payload.assets.goldenWaxSeal, 'https://example.com/custom-seal.png');
    assert.equal(payload.assets.callaLily, 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4');
    assert.equal(payload.assets.persianCardBgImage, '');
    assert.equal(payload.assets.englishCardBgImage, 'https://example.com/back-card.jpg');
    assert.equal(Object.keys(payload.assets).length, 8);
  });

  it('merges partial remote data onto defaults including custom theme and new default card backgrounds', () => {
    const merged = mergeInvitationWithDefaults({
      title: 'جشن عروسی سارا و آرش',
      autoFlipSeconds: 8,
      persianFront: {
        coupleNames: 'سارا و آرش',
        venueName: 'باغ تالار رز',
      },
      stamp: {
        line1: 'forever',
      },
      theme: {
        persianCardBg: '#3f574b',
        modalAccent: 'invalid',
      },
      assets: {
        goldenWaxSeal: 'https://example.com/seal.png',
        parchmentMarble: 'ftp://unsupported.example/tex.jpg',
      },
    });

    assert.equal(merged.title, 'جشن عروسی سارا و آرش');
    assert.equal(merged.autoFlipSeconds, 8);
    assert.equal(merged.persianBack.coupleNames, 'سارا و آرش');
    assert.equal(merged.persianBack.venueName, 'باغ تالار رز');
    assert.equal(merged.persianBack.bismillah, WEDDING_CONFIG.persianBack.bismillah);
    assert.equal(merged.stamp.line1, 'forever');
    assert.equal(merged.stamp.line2, WEDDING_CONFIG.stamp.line2);
    assert.equal(merged.theme.persianCardBg, '#3f574b');
    assert.equal(merged.theme.modalAccent, WEDDING_CONFIG.theme.modalAccent);
    assert.equal(merged.assets.goldenWaxSeal, 'https://example.com/seal.png');
    assert.equal(merged.assets.parchmentMarble, WEDDING_CONFIG.assets.parchmentMarble);
    assert.equal(merged.assets.persianCardBgImage, WEDDING_CONFIG.assets.persianCardBgImage);
    assert.equal(merged.assets.englishCardBgImage, WEDDING_CONFIG.assets.englishCardBgImage);
    assert.equal(Object.keys(merged.textLayout).length, 11);
  });

  it('clamps textLayout coordinates, fontScale, and rejects invalid fontId characters', () => {
    const cleaned = sanitizeTextLayout({
      p_couple: { x: 999, y: -500, fontScale: 5, fontId: 'font_abc123' },
      e_names: { x: -200, y: 12.6, fontScale: 0.1, fontId: 'bad;font<script>' },
    });

    assert.deepEqual(cleaned.p_couple, {
      x: 150,
      y: -220,
      fontScale: 2,
      fontId: 'font_abc123',
    });
    assert.deepEqual(cleaned.e_names, {
      x: -150,
      y: 13,
      fontScale: 0.5,
      fontId: '',
    });
    assert.deepEqual(cleaned.p_bismillah, { x: 0, y: 0, fontScale: 1, fontId: '' });
    assert.equal(Object.keys(cleaned).length, 11);
  });

  it('parses coordinates from Google Maps URLs and plain lat/lng strings', () => {
    assert.deepEqual(
      parseGoogleMapsCoordinates('https://www.google.com/maps/place/Azadi/@35.699738,51.338097,17z'),
      [35.699738, 51.338097]
    );
    assert.deepEqual(
      parseGoogleMapsCoordinates('https://maps.google.com/?q=35.7219,51.3347'),
      [35.7219, 51.3347]
    );
    assert.deepEqual(
      parseGoogleMapsCoordinates('https://www.google.com/maps/place/Test/data=!3d35.71!4d51.41'),
      [35.71, 51.41]
    );
    assert.deepEqual(parseGoogleMapsCoordinates('35.6892, 51.3890'), [35.6892, 51.389]);
    assert.equal(parseGoogleMapsCoordinates('not a map link'), null);
    assert.equal(parseGoogleMapsCoordinates('95.0, 200.0'), null);
  });

  it('sanitizes custom navigation URLs, resolves only Google Maps and Neshan, and strips legacy Balad slot', () => {
    assert.equal(
      sanitizeNavigationUrl('https://maps.app.goo.gl/abc123'),
      'https://maps.app.goo.gl/abc123'
    );
    assert.equal(sanitizeNavigationUrl('nshn.ir/my-venue'), 'https://nshn.ir/my-venue');
    assert.equal(sanitizeNavigationUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeNavigationUrl('data:text/html,<script>'), '');

    // Defaults carry the final live Google Maps & Neshan links with zero Balad
    assert.equal(WEDDING_CONFIG.detailsModal.navigationLinks.length, 2);
    assert.equal(
      WEDDING_CONFIG.detailsModal.navigationLinks[0].url,
      'https://maps.app.goo.gl/mK6bApBzB6vQAk1y6'
    );
    assert.equal(
      WEDDING_CONFIG.detailsModal.navigationLinks[1].url,
      'https://nshn.ir/rbZP8WW5qKOy'
    );

    const mutated = structuredClone(WEDDING_CONFIG);
    mutated.detailsModal.navigationLinks = [
      { label: 'گوگل‌مپ', url: 'https://maps.app.goo.gl/mK6bApBzB6vQAk1y6' },
      { label: 'نشان', url: 'nshn.ir/rbZP8WW5qKOy' },
    ];
    mutated.detailsModal.gardenAddress = 'جاده شمس‌آباد، نبش کوچه باغ';
    const payload = sanitizeInvitationForFirestore(mutated, 'uid_owner_123');
    assert.equal(Object.keys(payload.detailsModal).length, 20);
    assert.equal(payload.detailsModal.gardenAddress, 'جاده شمس‌آباد، نبش کوچه باغ');
    assert.deepEqual(payload.detailsModal.navigationLinks, [
      { label: 'گوگل‌مپ', url: 'https://maps.app.goo.gl/mK6bApBzB6vQAk1y6' },
      { label: 'نشان', url: 'https://nshn.ir/rbZP8WW5qKOy' },
    ]);

    // Legacy remote doc containing old locationTitle, missing gardenAddress, and 3rd Balad slot
    const mergedLegacy = mergeInvitationWithDefaults({
      detailsModal: {
        locationTitle: 'موقعیت مکانی',
        navigationLinks: [
          { label: 'گوگل‌مپ', url: 'https://maps.app.goo.gl/mK6bApBzB6vQAk1y6' },
          { label: 'نشان', url: 'https://nshn.ir/rbZP8WW5qKOy' },
          { label: 'بلد', url: '' },
        ],
      },
    });
    assert.equal(mergedLegacy.detailsModal.locationTitle, 'موقعیت مکانی رستوران');
    assert.equal(mergedLegacy.detailsModal.gardenAddress, WEDDING_CONFIG.detailsModal.gardenAddress);
    assert.equal(mergedLegacy.detailsModal.navigationLinks.length, 2);

    const buttons = resolveNavigationButtons(
      mergedLegacy.detailsModal.navigationLinks,
      [32.3653, 48.407876]
    );
    assert.equal(buttons.length, 2);
    assert.equal(buttons[0].label, 'گوگل‌مپ');
    assert.equal(buttons[0].href, 'https://maps.app.goo.gl/mK6bApBzB6vQAk1y6');
    assert.equal(buttons[0].isCustom, true);
    assert.equal(buttons[1].label, 'نشان');
    assert.equal(buttons[1].href, 'https://nshn.ir/rbZP8WW5qKOy');
    assert.equal(buttons[1].isCustom, true);
    assert.equal(
      buttons.some((b) => b.label.includes('بلد') || b.href.includes('balad.ir')),
      false
    );
  });
});

