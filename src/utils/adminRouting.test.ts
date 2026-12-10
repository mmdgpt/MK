import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPublicInvitationUrl, isAdminAccessLocation } from './adminRouting';
import {
  mergeInvitationWithDefaults,
  sanitizeInvitationForFirestore,
} from './invitationSanitizer';
import { WEDDING_CONFIG } from '../data/weddingConfig';

describe('isAdminAccessLocation', () => {
  it('returns false for public invitation domain and root path', () => {
    assert.equal(
      isAdminAccessLocation({ hostname: 'mk.postall.workers.dev', pathname: '/' }),
      false
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'MK.postall.workers.dev', pathname: '/index.html' }),
      false
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'localhost', pathname: '/' }),
      false
    );
  });

  it('matches dedicated admin subdomains for mk.postall.workers.dev and general hosts', () => {
    assert.equal(
      isAdminAccessLocation({ hostname: 'admin.mk.postall.workers.dev', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'mk-admin.postall.workers.dev', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'admin.postall.workers.dev', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'panel.mk.postall.workers.dev', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'manage.postall.workers.dev', pathname: '/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'admin.localhost', pathname: '/' }),
      true
    );
  });

  it('matches hidden direct paths and hash route without false positives', () => {
    assert.equal(
      isAdminAccessLocation({ hostname: 'mk.postall.workers.dev', pathname: '/mk-admin' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'mk.postall.workers.dev', pathname: '/mk-admin/' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'localhost', pathname: '/admin-panel' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'localhost', pathname: '/', hash: '#/mk-admin' }),
      true
    );
    assert.equal(
      isAdminAccessLocation({ hostname: 'mk.postall.workers.dev', pathname: '/mk-admin-other' }),
      false
    );
  });
});

describe('getPublicInvitationUrl', () => {
  it('strips admin subdomain prefixes cleanly', () => {
    assert.equal(
      getPublicInvitationUrl({
        protocol: 'https:',
        host: 'admin.mk.postall.workers.dev',
        hostname: 'admin.mk.postall.workers.dev',
      }),
      'https://mk.postall.workers.dev/'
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

  it('returns root URL on public hostname', () => {
    assert.equal(
      getPublicInvitationUrl({
        protocol: 'https:',
        host: 'mk.postall.workers.dev',
        hostname: 'mk.postall.workers.dev',
      }),
      'https://mk.postall.workers.dev/'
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
  });
});
