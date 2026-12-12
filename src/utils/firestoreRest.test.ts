import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decodeFirestoreRestDocument } from './firestoreRest';
import { mergeInvitationWithDefaults } from './invitationSanitizer';

describe('firestoreRest', () => {
  it('decodes nested Firestore REST fields into a plain object compatible with mergeInvitationWithDefaults', () => {
    const rawRestResponse = {
      name: 'projects/test/databases/db/documents/invitations/main',
      fields: {
        title: { stringValue: 'عروسی محمد و کوثر' },
        autoFlipSeconds: { integerValue: '12' },
        persianFront: {
          mapValue: {
            fields: {
              coupleNames: { stringValue: 'محمد و کوثر' },
              venueName: { stringValue: 'رستوران لطفی' },
            },
          },
        },
        detailsModal: {
          mapValue: {
            fields: {
              coordinates: {
                arrayValue: {
                  values: [{ doubleValue: 32.3653 }, { doubleValue: 48.407876 }],
                },
              },
            },
          },
        },
        assets: {
          mapValue: {
            fields: {
              whiteOrchid: { stringValue: '' },
            },
          },
        },
        textLayout: {
          mapValue: {
            fields: {
              p_couple: {
                mapValue: {
                  fields: {
                    x: { integerValue: '5' },
                    y: { integerValue: '15' },
                    fontScale: { doubleValue: 1.5 },
                    fontId: { stringValue: '' },
                  },
                },
              },
            },
          },
        },
      },
    };

    const decoded = decodeFirestoreRestDocument(rawRestResponse);
    assert.ok(decoded);
    const merged = mergeInvitationWithDefaults(decoded);
    assert.equal(merged.title, 'عروسی محمد و کوثر');
    assert.equal(merged.autoFlipSeconds, 12);
    assert.equal(merged.persianBack.coupleNames, 'محمد و کوثر');
    assert.deepEqual(merged.detailsModal.coordinates, [32.3653, 48.407876]);
    assert.equal(merged.assets.whiteOrchid, '');
    assert.deepEqual(merged.textLayout.p_couple, { x: 5, y: 15, fontScale: 1.5, fontId: '' });
  });

  it('returns null for missing or error REST responses', () => {
    assert.equal(decodeFirestoreRestDocument(null), null);
    assert.equal(decodeFirestoreRestDocument({ error: { code: 404 } }), null);
  });
});
