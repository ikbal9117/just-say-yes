/**
 * Security Rules Verification Suite — Dirty Dozen Adversarial Payloads
 * Mirrors the 12 test cases defined in security_spec.md against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: 'anonymous' | 'unverified_user' | 'owner_alice' | 'attacker_bob';
  payload?: Record<string, unknown>;
  expectedRuleDecision: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Invitation Create',
    operation: 'create',
    path: '/invitations/spoof123',
    actor: 'owner_alice',
    payload: { id: 'spoof123', creatorUid: 'bob' },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().creatorUid == request.auth.uid',
  },
  {
    id: 2,
    name: 'Unverified Email Creator Write',
    operation: 'create',
    path: '/invitations/unverif1',
    actor: 'unverified_user',
    payload: { id: 'unverif1', creatorUid: 'unverified_uid' },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Invitation Create',
    operation: 'create',
    path: '/invitations/shadow01',
    actor: 'owner_alice',
    payload: { id: 'shadow01', creatorUid: 'alice', isAdmin: true },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidInvitation() strict keys().hasOnly([...])',
  },
  {
    id: 4,
    name: 'Pre-YES Secret Vault Exfiltration',
    operation: 'get',
    path: '/invitations/abc12345/secret/reveal',
    actor: 'anonymous',
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'exists(/databases/$(database)/documents/invitations/$(invitationId)/acceptances/unlocked)',
  },
  {
    id: 5,
    name: 'Fake Unlock Receipt Without Atomic YES Session',
    operation: 'create',
    path: '/invitations/abc12345/acceptances/unlocked',
    actor: 'anonymous',
    payload: { invitationId: 'abc12345', lastSessionId: 'sess_fake1234' },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'getAfter(.../sessions/$(incoming().lastSessionId)).data.saidYes == true',
  },
  {
    id: 6,
    name: 'Unauthorized Analytics Session Scraping',
    operation: 'list',
    path: '/invitations/abc12345/sessions',
    actor: 'attacker_bob',
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'Master Gate get(.../invitations/$(invitationId)).data.creatorUid == request.auth.uid',
  },
  {
    id: 7,
    name: 'Blanket Invitation Collection Listing',
    operation: 'list',
    path: '/invitations',
    actor: 'attacker_bob',
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if isVerifiedUser() && existing().creatorUid == request.auth.uid',
  },
  {
    id: 8,
    name: 'Terminal State Rollback After YES',
    operation: 'update',
    path: '/invitations/abc12345/sessions/sess_12345678',
    actor: 'anonymous',
    payload: { saidYes: false, yesAt: null },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().saidYes == false terminal state lock',
  },
  {
    id: 9,
    name: 'Value Poisoning and String Size Exhaustion',
    operation: 'update',
    path: '/invitations/abc12345',
    actor: 'owner_alice',
    payload: { question: 'x'.repeat(5000), accentColor: 'not-a-hex' },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidInvitation(incoming()) wraps entire update block',
  },
  {
    id: 10,
    name: 'ID Poisoning with Special Characters',
    operation: 'create',
    path: '/invitations/bad$id!with*symbols',
    actor: 'owner_alice',
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(invitationId) matches ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 11,
    name: 'Immutable createdAt / creatorUid Tampering',
    operation: 'update',
    path: '/invitations/abc12345',
    actor: 'owner_alice',
    payload: { creatorUid: 'bob', createdAt: '2020-01-01T00:00:00Z' },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().creatorUid == existing().creatorUid && incoming().createdAt == existing().createdAt',
  },
  {
    id: 12,
    name: 'Session Creation Against Paused Invitation',
    operation: 'create',
    path: '/invitations/paused01/sessions/sess_99999999',
    actor: 'anonymous',
    payload: { invitationId: 'paused01', sessionId: 'sess_99999999', saidYes: false },
    expectedRuleDecision: 'PERMISSION_DENIED',
    enforcedByRule: 'get(.../invitations/$(invitationId)).data.isActive == true',
  },
];
