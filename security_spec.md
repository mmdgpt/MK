# Security Specification — Digital Wedding Invitation & Admin Panel

## 1. Data Invariants
1. Public guests can `get` only `/invitations/main` (public display content, zero PII). Public guests can never `list` `/invitations` or modify `/invitations/main`.
2. Only a verified administrator (`request.auth.token.email == 'mmdgptt@gmail.com' && request.auth.token.email_verified == true` or a UID present in `/admins/{uid}` with `email_verified == true`) may create, update, or delete `/invitations/main`, and read, list, or delete `/invitations/main/rsvps/*`.
3. Any guest may submit a new RSVP document to `/invitations/main/rsvps/{rsvpId}` with a valid document ID (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), strict allowlisted keys, bounded string sizes (`guestName` 1..120, `memorialMessage` 0..1000, `submittedTimeLabel` 1..40), valid attendance enum (`yes` | `no`), and server timestamp (`createdAt == request.time`).
4. Guests cannot read, list, update, or delete other guests' RSVP entries (protecting guest names and private memorial notes).
5. No user can self-register as an admin in `/admins/{uid}`; only the bootstrapped verified owner may manage `/admins`.
6. Every string field in `InvitationSettings` and `RsvpEntry` has an explicit `.size()` cap and every timestamp field is strictly validated against `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Invitation Tampering**: Unauthenticated `update` on `/invitations/main` attempting to change `persianFront.coupleNames`.
2. **Non-Admin Authenticated Tampering**: Signed-in verified user (`attacker@example.com`) attempting `set`/`update` on `/invitations/main`.
3. **Unverified Admin Email Spoofing**: Auth token claiming `email: 'mmdgptt@gmail.com'` with `email_verified: false` attempting `update` on `/invitations/main`.
4. **Shadow Field Injection on Invitation**: Admin attempting `update` on `/invitations/main` with extra ghost key `isSuperAdmin: true`.
5. **Client Timestamp Forgery on Invitation**: Admin sending `updatedAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
6. **Oversized String DoW Attack on Invitation**: Admin sending `title` with 5,000 characters (`> 140`).
7. **Self-Assigned Admin Escalation**: Non-owner user attempting `create` on `/admins/{ownUid}`.
8. **Guest RSVP Scraping (`list`)**: Unauthenticated or non-admin user attempting `list` on `/invitations/main/rsvps`.
9. **RSVP Shadow Field Injection**: Guest creating an RSVP with extra field `approved: true`.
10. **RSVP Attendance Enum Poisoning**: Guest creating an RSVP with `attendance: 'maybe'` or numeric `1`.
11. **RSVP Document ID Poisoning**: Guest creating `/invitations/main/rsvps/invalid$id!with/spaces` or a 200-char ID.
12. **RSVP Tampering / Deletion by Guest**: Guest attempting `update` or `delete` on an existing `/invitations/main/rsvps/{rsvpId}`.
