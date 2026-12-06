# Security Specification — Just Say Yes!

## 1. Data Invariants

1. **Creator Ownership Integrity**: Every invitation document at `/invitations/{invitationId}` has an immutable `creatorUid` equal to the verified `request.auth.uid` who created it. No other user can edit, pause, delete, or list another creator's invitations.
2. **Secret Message Vault Isolation**: The secret reveal message is stored exclusively in `/invitations/{invitationId}/secret/reveal`, never in the public `/invitations/{invitationId}` document. Public `get` access to `/secret/reveal` is strictly denied until an active invitation has a committed YES receipt at `/invitations/{invitationId}/acceptances/unlocked`.
3. **Atomic YES Confirmation**: Writing `/invitations/{invitationId}/acceptances/unlocked` requires `getAfter(...)` verification that the referenced `/sessions/{sessionId}` document committed `saidYes == true` in the same atomic batch.
4. **Private Creator Analytics**: Only the authenticated, email-verified invitation creator can `get` or `list` documents under `/invitations/{invitationId}/sessions/{sessionId}` or `/invitations/{invitationId}/acceptances/{docId}`.
5. **Terminal State Locking**: Once a receiver session has `saidYes == true`, that session document can never be modified again.
6. **Temporal Integrity & Bounded Payloads**: All timestamps (`createdAt`, `updatedAt`, `visitedAt`, `yesAt`, `acceptedAt`) must equal `request.time`. Every string field has strict `.size()` bounds and hex/ID regex validation matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Category | Target Path | Adversarial Payload / Action | Expected Result |
|---|-----------------|-------------|------------------------------|-----------------|
| 1 | **Identity Spoofing** | `CREATE /invitations/spoof123` | Authenticated user `alice` sets `creatorUid: "bob"` | `PERMISSION_DENIED` |
| 2 | **Unverified Email Bypass** | `CREATE /invitations/unverif1` | Authenticated user with `email_verified: false` attempts creation | `PERMISSION_DENIED` |
| 3 | **Shadow Field Injection** | `CREATE /invitations/shadow01` | Valid invitation payload plus ghost field `isAdmin: true` | `PERMISSION_DENIED` |
| 4 | **Pre-YES Secret Exfiltration** | `GET /invitations/abc12345/secret/reveal` | Unauthenticated receiver reads secret before any YES acceptance exists | `PERMISSION_DENIED` |
| 5 | **Fake Unlock Without YES Session** | `CREATE /invitations/abc12345/acceptances/unlocked` | Unauthenticated attacker writes `acceptances/unlocked` without atomically committing `saidYes: true` in `sessions/{lastSessionId}` | `PERMISSION_DENIED` |
| 6 | **Analytics Scraping (Query Trust)** | `LIST /invitations/abc12345/sessions` | Unauthenticated visitor or non-owner `bob` tries to list analytics sessions | `PERMISSION_DENIED` |
| 7 | **Invitation Collection Scraping** | `LIST /invitations` | Authenticated user `bob` queries all invitations without matching `creatorUid == "bob"` | `PERMISSION_DENIED` |
| 8 | **Terminal State Rollback** | `UPDATE /invitations/abc12345/sessions/sess_12345678` | Attacker attempts to flip `saidYes` from `true` back to `false` or change `noAttempts` after YES | `PERMISSION_DENIED` |
| 9 | **Value Poisoning / Size Exhaustion** | `UPDATE /invitations/abc12345` | Owner updates `question` to a 5,000-character string or non-hex `accentColor: "red"` | `PERMISSION_DENIED` |
| 10 | **ID Poisoning** | `CREATE /invitations/bad$id!with*symbols` | Creator submits invalid non-alphanumeric document ID | `PERMISSION_DENIED` |
| 11 | **Immutable Field Tampering** | `UPDATE /invitations/abc12345` | Owner tries to backdate `createdAt` or reassign `creatorUid` on update | `PERMISSION_DENIED` |
| 12 | **Paused Link Abuse** | `CREATE /invitations/paused01/sessions/sess_99999999` | Visitor tries to write analytics session or unlock secret on an invitation where `isActive == false` | `PERMISSION_DENIED` |
