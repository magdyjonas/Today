/**
 * Security Rules Verification Suite (Phase 0 — Dirty Dozen Payloads)
 * Maps each attack vector from security_spec.md against the hardened Firestore rules
 * for /users/{userId}, /users/{userId}/tasks/{taskId}, and /users/{userId}/widgets/{widgetId}.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  enforcedBy: string;
}

export const DIRTY_DOZEN_PAYLOADS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Cross-User Read',
    operation: 'get',
    path: '/users/userA/tasks/task_1',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) && existing().ownerId == request.auth.uid',
  },
  {
    id: 'DD-02',
    name: 'Cross-User List Query',
    operation: 'list',
    path: '/users/userA/tasks',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if isOwner(userId) && existing().ownerId == request.auth.uid',
  },
  {
    id: 'DD-03',
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA/tasks/task_unverified',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA', title: 'تست' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedUser() mandates request.auth.token.email_verified == true',
  },
  {
    id: 'DD-04',
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/userA/tasks/task_spoof',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', title: 'کار جعلی' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidDailyTask verifies data.ownerId == request.auth.uid && data.ownerId == userId',
  },
  {
    id: 'DD-05',
    name: 'Shadow Field Injection on Create',
    operation: 'create',
    path: '/users/userA/tasks/task_shadow',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'کار', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidDailyTask data.keys().hasOnly([...])',
  },
  {
    id: 'DD-06',
    name: 'Shadow Field Injection on Update',
    operation: 'update',
    path: '/users/userA/tasks/task_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { isVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidDailyTask + incoming().diff(existing()).affectedKeys().hasOnly(...)',
  },
  {
    id: 'DD-07',
    name: 'Immutable ownerId / createdAt Tampering',
    operation: 'update',
    path: '/users/userA/tasks/task_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt',
  },
  {
    id: 'DD-08',
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/userA/tasks/task_time',
    auth: { uid: 'userA', email_verified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z', updatedAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 'DD-09',
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: '/users/userA/tasks/bad$id!payload',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'تست' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(taskId) regex ^[a-zA-Z0-9_\\-]+$ && size <= 128',
  },
  {
    id: 'DD-10',
    name: 'Denial of Wallet Payload Oversize',
    operation: 'create',
    path: '/users/userA/tasks/task_huge',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'ا'.repeat(5000), notes: 'ب'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.title.size() <= 200 && data.notes.size() <= 600',
  },
  {
    id: 'DD-11',
    name: 'Invalid Jalali Date & Enum Value Poisoning',
    operation: 'create',
    path: '/users/userA/tasks/task_bad_enum',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', jalaliDate: '9999-99-99', priority: 'SUPER_URGENT' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'regex ^1[34][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$ && enum check',
  },
  {
    id: 'DD-12',
    name: 'Orphaned Subcollection Write Without Parent User Doc',
    operation: 'create',
    path: '/users/newUserNoDoc/tasks/task_orphan',
    auth: { uid: 'newUserNoDoc', email_verified: true },
    payload: { ownerId: 'newUserNoDoc', title: 'کار یتیم' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/databases/$(database)/documents/users/$(userId))',
  },
];
