import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WEDDING_CONFIG } from '../data/weddingConfig';
import {
  buildBackupPayload,
  buildRsvpsCsv,
  formatBackupFilename,
  parseBackupPayload,
} from './backupPayload';

describe('backupPayload', () => {
  it('round-trips full wedding config, rsvps, custom fonts, and uploaded music cleanly', () => {
    const customConfig = structuredClone(WEDDING_CONFIG);
    customConfig.persianBack.coupleNames = 'محمد و کوثر';
    customConfig.englishFront.brideName = 'Kowsar';
    customConfig.theme.persianCardBg = '#5c1824';
    customConfig.textLayout.p_couple = { x: 12, y: -18, fontScale: 1.25, fontId: 'font_test1' };

    const built = buildBackupPayload({
      config: customConfig,
      rsvps: [
        {
          id: 'r1',
          guestName: 'سارا رضایی',
          attendance: 'yes',
          memorialMessage: 'مبارک باشد!',
          submittedTimeLabel: '۱۸:۳۰',
          createdAtMs: 1700000000000,
        },
      ],
      music: {
        mode: 'upload',
        name: 'love.mp3',
        mimeType: 'audio/mpeg',
        url: '',
        dataBase64: 'SGVsbG8=',
      },
      fonts: [
        {
          id: 'font_test1',
          name: 'نستعلیق',
          family: 'WeddingCustom_font_test1',
          mimeType: 'font/woff2',
          dataBase64: 'Rk9OVA==',
        },
      ],
      exportedAt: new Date('2026-12-10T10:15:00.000Z'),
    });

    const parsed = parseBackupPayload(JSON.stringify(built));
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.equal(parsed.payload.config.persianBack.coupleNames, 'محمد و کوثر');
    assert.equal(parsed.payload.config.englishFront.brideName, 'Kowsar');
    assert.equal(parsed.payload.config.theme.persianCardBg, '#5c1824');
    assert.deepEqual(parsed.payload.config.textLayout.p_couple, {
      x: 12,
      y: -18,
      fontScale: 1.25,
      fontId: 'font_test1',
    });
    assert.equal(parsed.payload.rsvps.length, 1);
    assert.equal(parsed.payload.media.music.mode, 'upload');
    assert.equal(parsed.payload.media.music.dataBase64, 'SGVsbG8=');
    assert.equal(parsed.payload.media.fonts.length, 1);
    assert.equal(parsed.payload.media.fonts[0].name, 'نستعلیق');
  });

  it('rejects malformed JSON and wrong schema files gracefully', () => {
    const empty = parseBackupPayload('   ');
    assert.equal(empty.ok, false);

    const badJson = parseBackupPayload('{not-json');
    assert.equal(badJson.ok, false);

    const wrongSchema = parseBackupPayload(JSON.stringify({ schema: 'other', version: 1, config: {} }));
    assert.equal(wrongSchema.ok, false);
  });

  it('sanitizes unsafe URLs and out-of-bounds layout values when importing a backup', () => {
    const malicious = {
      schema: 'wedding-invitation-backup',
      version: 1,
      exportedAtIso: '2026-12-10T00:00:00.000Z',
      config: {
        title: 'تست',
        assets: {
          bridalLaceBg: 'javascript:alert(1)',
        },
        textLayout: {
          p_couple: { x: 9999, y: -9999, fontScale: 9, fontId: '<bad>' },
        },
      },
      media: {
        music: { mode: 'url', url: 'javascript:alert(1)', name: 'bad' },
        fonts: [{ id: 'bad;id', family: 'x', dataBase64: 'abc' }],
      },
    };

    const parsed = parseBackupPayload(JSON.stringify(malicious));
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.equal(parsed.payload.config.assets.bridalLaceBg, WEDDING_CONFIG.assets.bridalLaceBg);
    assert.deepEqual(parsed.payload.config.textLayout.p_couple, {
      x: 150,
      y: -220,
      fontScale: 2,
      fontId: '',
    });
    assert.equal(parsed.payload.media.music.mode, 'default');
    assert.equal(parsed.payload.media.fonts.length, 0);
  });

  it('exports UTF-8 BOM CSV with properly escaped commas, quotes, and newlines', () => {
    const csv = buildRsvpsCsv([
      {
        id: '1',
        guestName: 'علی، "مهدی"',
        attendance: 'yes',
        memorialMessage: 'خط اول\nخط دوم',
        submittedTimeLabel: '۱۹:۰۰',
        createdAtMs: null,
      },
      {
        id: '2',
        guestName: 'مریم',
        attendance: 'no',
        memorialMessage: '',
        submittedTimeLabel: '۲۰:۱۰',
        createdAtMs: null,
      },
    ]);

    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('"علی، ""مهدی""",شرکت می‌کند,"خط اول\nخط دوم",۱۹:۰۰'));
    assert.ok(csv.includes('مریم,شرکت نمی‌کند,,۲۰:۱۰'));
  });

  it('formats date-stamped backup filenames cleanly', () => {
    const name = formatBackupFilename('wedding-backup', 'json', new Date(2026, 11, 5, 9, 4));
    assert.equal(name, 'wedding-backup-2026-12-05_09-04.json');
  });
});
