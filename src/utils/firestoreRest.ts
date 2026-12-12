/**
 * Pure decoder for Google Cloud Firestore v1 REST API document payloads.
 * Used as a fast HTTPS fallback alongside the Firebase SDK so guests on any
 * phone or network immediately receive the latest Admin Panel invitation data.
 */
export function decodeFirestoreRestValue(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const v = value as Record<string, unknown>;
  if ('stringValue' in v) return String(v.stringValue ?? '');
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return String(v.timestampValue ?? '');
  if ('arrayValue' in v) {
    const arr = v.arrayValue as { values?: unknown[] } | undefined;
    return Array.isArray(arr?.values) ? arr.values.map(decodeFirestoreRestValue) : [];
  }
  if ('mapValue' in v) {
    const map = v.mapValue as { fields?: Record<string, unknown> } | undefined;
    const out: Record<string, unknown> = {};
    if (map?.fields && typeof map.fields === 'object') {
      for (const [key, fieldVal] of Object.entries(map.fields)) {
        out[key] = decodeFirestoreRestValue(fieldVal);
      }
    }
    return out;
  }
  return value;
}

/**
 * Decodes a Firestore REST document response (`{ name, fields, updateTime }`) into a plain object.
 * Returns null if the response has no `fields`.
 */
export function decodeFirestoreRestDocument(
  rawDoc: unknown
): Record<string, unknown> | null {
  if (!rawDoc || typeof rawDoc !== 'object') return null;
  const docObj = rawDoc as { fields?: Record<string, unknown> };
  if (!docObj.fields || typeof docObj.fields !== 'object') return null;
  return decodeFirestoreRestValue({ mapValue: { fields: docObj.fields } }) as Record<
    string,
    unknown
  >;
}
