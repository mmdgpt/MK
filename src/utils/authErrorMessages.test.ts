import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatAdminAuthError } from './authErrorMessages';

describe('formatAdminAuthError', () => {
  it('identifies auth/unauthorized-domain and returns Firebase Console settings link with hostname', () => {
    const res = formatAdminAuthError(
      { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
      'mkpostal.ir',
      'gen-lang-client-0821643761'
    );
    assert.equal(res.code, 'auth/unauthorized-domain');
    assert.equal(res.isUnauthorizedDomain, true);
    assert.equal(res.suggestRedirect, false);
    assert.equal(res.hostname, 'mkpostal.ir');
    assert.equal(
      res.consoleAuthSettingsUrl,
      'https://console.firebase.google.com/project/gen-lang-client-0821643761/authentication/settings'
    );
    assert.ok(res.message.includes('mkpostal.ir'));
  });

  it('suggests redirect fallback when browser blocks Google sign-in popup', () => {
    const res = formatAdminAuthError(
      new Error('Firebase: Error (auth/popup-blocked).'),
      'admin.mkpostal.ir',
      'gen-lang-client-0821643761'
    );
    assert.equal(res.code, 'auth/popup-blocked');
    assert.equal(res.isUnauthorizedDomain, false);
    assert.equal(res.suggestRedirect, true);
  });

  it('handles popup-closed-by-user and network errors clearly without suggesting redirect', () => {
    const closed = formatAdminAuthError(
      { code: 'auth/popup-closed-by-user' },
      'mkpostal.ir',
      'gen-lang-client-0821643761'
    );
    assert.equal(closed.code, 'auth/popup-closed-by-user');
    assert.equal(closed.suggestRedirect, false);

    const network = formatAdminAuthError(
      { code: 'auth/network-request-failed' },
      'mkpostal.ir',
      'gen-lang-client-0821643761'
    );
    assert.equal(network.code, 'auth/network-request-failed');
    assert.equal(network.suggestRedirect, false);
    assert.ok(network.message.includes('اینترنت'));
  });
});
