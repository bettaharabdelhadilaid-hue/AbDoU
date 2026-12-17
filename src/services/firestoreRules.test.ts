import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

describe('Firestore Security Rules & Blueprint Integrity', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const blueprint = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
  );

  it('enforces rules_version = 2 and global default deny catch-all', () => {
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toContain('match /{document=**}');
    expect(rulesText).toContain('allow read, write: if false;');
  });

  it('enforces email_verified, ID regex hardening, and strict key allowlisting', () => {
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    expect(rulesText).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(rulesText).toContain('keys().hasAll(');
    expect(rulesText).toContain('keys().hasOnly(');
    expect(rulesText).toContain('affectedKeys().hasOnly(');
  });

  it('prevents self-assigned admin/teacher roles and isolates PII', () => {
    expect(rulesText).toContain("incoming().role == 'student'");
    expect(rulesText).toContain('match /private/{docId}');
    expect(rulesText).toContain('incoming().role == existing().role');
  });

  it('covers every collection declared in firebase-blueprint.json', () => {
    const paths = Object.keys(blueprint.firestore);
    expect(paths.length).toBe(8);
    expect(rulesText).toContain('match /users/{userId}');
    expect(rulesText).toContain('match /sessions/{sessionId}');
    expect(rulesText).toContain('match /certificates/{certId}');
    expect(rulesText).toContain('match /classrooms/{classroomId}');
    expect(rulesText).toContain('match /students/{studentRecordId}');
    expect(rulesText).toContain('match /assignments/{assignmentId}');
    expect(rulesText).toContain('match /teacherRequests/{requestId}');
  });
});
