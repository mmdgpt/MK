import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { OWNER_ADMIN_EMAIL, WEDDING_CONFIG, WeddingEventConfig } from '../data/weddingConfig';
import { decodeFirestoreRestDocument } from '../utils/firestoreRest';
import {
  mergeInvitationWithDefaults,
  sanitizeInvitationForFirestore,
} from '../utils/invitationSanitizer';
import { db, handleFirestoreError, OperationType } from './firebase';

export const INVITATION_DOC_PATH = 'invitations/main';
export const RSVPS_COLLECTION_PATH = 'invitations/main/rsvps';

export interface AdminRsvpRecord {
  id: string;
  guestName: string;
  attendance: 'yes' | 'no';
  memorialMessage: string;
  submittedTimeLabel: string;
  createdAtMs: number | null;
}

async function fetchInvitationConfigViaRest(): Promise<WeddingEventConfig | null> {
  if (typeof fetch === 'undefined') return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId
  )}/documents/invitations/main`;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const raw = await res.json();
    const decoded = decodeFirestoreRestDocument(raw);
    if (!decoded) return null;
    return mergeInvitationWithDefaults(decoded);
  } catch {
    return null;
  }
}

/**
 * Live-subscribes to the single public invitation document (`invitations/main`).
 * Runs a fast one-shot HTTPS REST fetch in parallel with Firestore's realtime listener
 * so guests on any phone or network immediately see the latest Admin Panel settings.
 */
export function subscribeInvitationConfig(
  onConfig: (config: WeddingEventConfig, hasRemoteDoc: boolean) => void
): () => void {
  let disposed = false;
  let receivedRealtimeSnapshot = false;

  void fetchInvitationConfigViaRest().then((restConfig) => {
    if (!disposed && !receivedRealtimeSnapshot && restConfig) {
      onConfig(restConfig, true);
    }
  });

  const ref = doc(db, 'invitations', 'main');
  const unsub = onSnapshot(
    ref,
    (snap) => {
      receivedRealtimeSnapshot = true;
      if (snap.exists()) {
        onConfig(mergeInvitationWithDefaults(snap.data()), true);
      } else {
        onConfig(structuredClone(WEDDING_CONFIG), false);
      }
    },
    (error) => {
      // Log structured error info cleanly without crashing the public guest experience
      try {
        handleFirestoreError(error, OperationType.GET, INVITATION_DOC_PATH);
      } catch {
        // Keep current config (either REST-fetched or built-in synced defaults)
      }
    }
  );

  return () => {
    disposed = true;
    unsub();
  };
}

/**
 * Verifies whether the signed-in Firebase user is the owner admin or listed in `/admins/{uid}`.
 */
export async function checkIsAuthorizedAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if ((user.email || '').toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      return false;
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Saves sanitized invitation configuration to `invitations/main` (admin-only per firestore.rules).
 */
export async function saveInvitationConfig(
  config: WeddingEventConfig,
  uid: string
): Promise<void> {
  const sanitized = sanitizeInvitationForFirestore(config, uid);
  const payload = {
    ...sanitized,
    updatedAt: serverTimestamp(),
  };

  try {
    await withTimeout(
      setDoc(doc(db, 'invitations', 'main'), payload),
      15000,
      'network-timeout: اتصال به پایگاه داده بیش از حد طول کشید'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, INVITATION_DOC_PATH);
  }
}

/**
 * Persists a public guest RSVP entry into `invitations/main/rsvps/{rsvpId}`.
 */
export async function submitGuestRsvp(input: {
  guestName: string;
  attendance: 'yes' | 'no';
  memorialMessage: string;
  submittedTimeLabel: string;
}): Promise<string> {
  const rand = Math.random().toString(36).slice(2, 10);
  const rsvpId = `rsvp_${Date.now()}_${rand}`;
  const path = `${RSVPS_COLLECTION_PATH}/${rsvpId}`;

  const payload = {
    guestName: input.guestName.trim().slice(0, 120),
    attendance: input.attendance,
    memorialMessage: input.memorialMessage.trim().slice(0, 1000),
    submittedTimeLabel: input.submittedTimeLabel.trim().slice(0, 40) || 'ثبت‌شده',
    createdAt: serverTimestamp(),
  };

  try {
    await withTimeout(
      setDoc(doc(db, 'invitations', 'main', 'rsvps', rsvpId), payload),
      8000,
      'network-timeout'
    );
    return rsvpId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Fetches recent guest RSVPs for the authenticated Admin Panel (default 100, up to 500 for backups).
 */
export async function fetchAdminRsvps(maxLimit = 100): Promise<AdminRsvpRecord[]> {
  try {
    const q = query(
      collection(db, 'invitations', 'main', 'rsvps'),
      orderBy('createdAt', 'desc'),
      limit(maxLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAt = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : null;
      return {
        id: d.id,
        guestName: typeof data.guestName === 'string' ? data.guestName : '',
        attendance: data.attendance === 'no' ? 'no' : 'yes',
        memorialMessage: typeof data.memorialMessage === 'string' ? data.memorialMessage : '',
        submittedTimeLabel:
          typeof data.submittedTimeLabel === 'string' ? data.submittedTimeLabel : '',
        createdAtMs: createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, RSVPS_COLLECTION_PATH);
  }
}

/**
 * Deletes a guest RSVP entry (admin-only per firestore.rules).
 */
export async function deleteAdminRsvp(rsvpId: string): Promise<void> {
  const path = `${RSVPS_COLLECTION_PATH}/${rsvpId}`;
  try {
    await deleteDoc(doc(db, 'invitations', 'main', 'rsvps', rsvpId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
