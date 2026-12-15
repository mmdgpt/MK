export interface LocationLike {
  hostname: string;
  pathname: string;
  hash?: string;
}

export const PUBLIC_CARD_URL = 'https://mkpostal.ir';
export const ADMIN_PANEL_URL = 'https://mkpostal.ir/mk-admin';

const ADMIN_SUBDOMAIN_PREFIXES = ['admin.', 'panel.', 'manage.', 'mk-admin.'];
const ADMIN_PATH_PREFIXES = ['/mk-admin', '/admin-panel'];

/**
 * Determines whether the current browser location should load the private Admin Panel.
 * Supports:
 * 1. Dedicated subdomains such as `admin.mkpostal.ir`, `mk-admin.mkpostal.ir`,
 *    `panel.mkpostal.ir`, `manage.mkpostal.ir`, or `admin.localhost`.
 * 2. Hidden direct paths `/mk-admin` or `#/mk-admin` when serving from `mkpostal.ir`
 *    (e.g., `https://mkpostal.ir/mk-admin` or `https://mkpostal.ir/#/mk-admin`).
 */
export function isAdminAccessLocation(loc: LocationLike): boolean {
  const host = (loc.hostname || '').trim().toLowerCase().replace(/^www\./, '');
  const path = (loc.pathname || '').trim().toLowerCase();
  const hash = (loc.hash || '').trim().toLowerCase();

  if (ADMIN_SUBDOMAIN_PREFIXES.some((prefix) => host.startsWith(prefix))) {
    return true;
  }

  if (
    ADMIN_PATH_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`)
    )
  ) {
    return true;
  }

  if (hash === '#/mk-admin' || hash.startsWith('#/mk-admin/')) {
    return true;
  }

  return false;
}

/**
 * Returns the public invitation URL derived from the current location
 * (stripping admin subdomains or hidden admin path segments).
 */
export function getPublicInvitationUrl(loc: {
  protocol: string;
  host: string;
  hostname: string;
  port?: string;
}): string {
  const normalizedHost = loc.hostname.replace(/^www\./i, '');
  const lowerHost = normalizedHost.toLowerCase();
  for (const prefix of ADMIN_SUBDOMAIN_PREFIXES) {
    if (lowerHost.startsWith(prefix)) {
      const strippedHost = normalizedHost.slice(prefix.length);
      const portPart = loc.port ? `:${loc.port}` : '';
      return `${loc.protocol}//${strippedHost}${portPart}/`;
    }
  }
  return `${loc.protocol}//${loc.host}/`;
}
