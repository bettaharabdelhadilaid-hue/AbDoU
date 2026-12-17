# SOROBAN MASTER PRO — Security Specification & Dirty Dozen Audit

## 1. Data Invariants
1. **No Self-Assigned Roles**: A user creating `/users/{userId}` can ONLY set `role: 'student'` unless they are a verified bootstrapped administrator.
2. **Immutable Ownership & Timestamps**: `uid`, `teacherId`, `classroomId`, and `createdAt` cannot be modified after creation. All `createdAt`/`updatedAt` fields must equal `request.time`.
3. **PII Isolation**: User email is stored exclusively in `/users/{userId}/private/info`, accessible only to `isOwner(userId)` or `isAdmin()`.
4. **Master Gate on Subcollections**: `/users/{userId}/sessions/*`, `/users/{userId}/certificates/*`, `/classrooms/{classroomId}/students/*`, and `/classrooms/{classroomId}/assignments/*` always verify parent document existence and ownership/teacher assignment.
5. **Email Verification Mandatory**: All writes require `request.auth.token.email_verified == true`.
6. **Strict Key Allowlisting & Type/Size Bounds**: Every `create` checks `keys().hasAll(...) && keys().hasOnly(...)` and every `update` checks `affectedKeys().hasOnly(...)` inside an explicit action branch wrapped by `isValid[Entity](incoming())`.
7. **Terminal State Locking**: Once a `teacherRequests/{requestId}` document reaches `'approved'` or `'rejected'`, non-admins cannot modify it.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Promotion on Sign-Up**: Student creates `/users/stu1` with `role: "admin"` -> **DENIED**.
2. **Shadow Field Injection**: User creates `/users/stu1` with extra ghost field `isVerified: true` -> **DENIED**.
3. **Role Escalation Update**: Student updates `/users/stu1` changing `role` from `"student"` to `"teacher"` -> **DENIED**.
4. **Cross-User Session Tampering**: Student A writes `/users/stuB/sessions/s1` -> **DENIED**.
5. **Cross-Student PII Read**: Teacher or Student B reads `/users/stuA/private/info` -> **DENIED**.
6. **Unverified Email Admin Spoof**: Token with `email: "bettaharabdelhadilaid@gmail.com"` and `email_verified: false` attempts admin read -> **DENIED**.
7. **ID Poisoning**: Creating `/classrooms/invalid..id$$` or 300-char ID -> **DENIED**.
8. **Value Poisoning / Size Overflow**: Creating `/classrooms/c1` with 500-char `name` -> **DENIED**.
9. **Classroom Hijack**: Teacher B lists or updates Classroom owned by Teacher A -> **DENIED**.
10. **Orphaned Subcollection Write**: Creating `/classrooms/nonexistent/students/s1` -> **DENIED**.
11. **Terminal State Bypass**: Re-opening a `'rejected'` teacher request as non-admin -> **DENIED**.
12. **Client-Provided Backdated Timestamp**: Creating a session with `createdAt` != `request.time` -> **DENIED**.
