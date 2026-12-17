import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CurriculumLevelId, DifficultyMode, OperationMode } from '../engines/exerciseGenerator';

export type UserRole = 'student' | 'teacher' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  currentLevel: CurriculumLevelId;
  totalPoints: number;
  exercisesCompleted: number;
  accuracyAvg: number;
  teacherId?: string;
  classroomId?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface LearningSessionRecord {
  id: string;
  uid: string;
  level: CurriculumLevelId;
  mode: 'practice' | 'assessment' | 'flash_anzan' | 'mental';
  correctCount: number;
  totalCount: number;
  accuracy: number;
  durationSeconds: number;
  createdAt?: Timestamp | string;
}

export interface CertificateRecord {
  id: string;
  uid: string;
  studentName: string;
  level: CurriculumLevelId;
  levelTitle: string;
  accuracy: number;
  issuedAt?: Timestamp | string;
}

export interface ClassroomRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  name: string;
  level: CurriculumLevelId;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ClassroomStudentRecord {
  id: string;
  classroomId: string;
  teacherId: string;
  fullName: string;
  level: CurriculumLevelId;
  accuracyAvg: number;
  completedExercises: number;
  notes: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ClassroomAssignmentRecord {
  id: string;
  classroomId: string;
  teacherId: string;
  title: string;
  level: CurriculumLevelId;
  operation: OperationMode;
  termsCount: number;
  exerciseCount: number;
  difficulty: DifficultyMode;
  createdAt?: Timestamp | string;
}

export interface TeacherRequestRecord {
  id: string;
  uid: string;
  displayName: string;
  schoolName: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

const BOOTSTRAPPED_ADMIN_EMAIL = 'bettaharabdelhadilaid@gmail.com';
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeText(input: string, maxLen: number, fallback = 'مستخدم'): string {
  const trimmed = (input || '').trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function makeSafeId(prefix: string): string {
  const raw = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

function assertValidId(id: string) {
  if (!ID_REGEX.test(id) || id.length > 128) {
    throw new Error(`Invalid Firestore ID format: ${id}`);
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  assertValidId(user.uid);
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      // Ensure private info is present
      try {
        const privSnap = await getDoc(privateRef);
        if (!privSnap.exists() && user.email) {
          await setDoc(privateRef, {
            uid: user.uid,
            email: sanitizeText(user.email, 160, 'unknown@example.com'),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore non-fatal private sync if offline
      }
      return data;
    }

    const isAdminUser =
      user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL;
    const initialRole: UserRole = isAdminUser ? 'admin' : 'student';
    const displayName = sanitizeText(user.displayName || 'متدرب السوروبان', 80);

    const newProfile = {
      uid: user.uid,
      displayName,
      role: initialRole,
      currentLevel: 0 as CurriculumLevelId,
      totalPoints: 0,
      exercisesCompleted: 0,
      accuracyAvg: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfile);
    if (user.email) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: sanitizeText(user.email, 160),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      ...newProfile,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateOwnProfileProgress(
  uid: string,
  patch: {
    displayName: string;
    currentLevel: CurriculumLevelId;
    totalPoints: number;
    exercisesCompleted: number;
    accuracyAvg: number;
  }
): Promise<void> {
  assertValidId(uid);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeText(patch.displayName, 80),
      currentLevel: Math.max(0, Math.min(7, Math.trunc(patch.currentLevel))),
      totalPoints: Math.max(0, Math.trunc(patch.totalPoints)),
      exercisesCompleted: Math.max(0, Math.trunc(patch.exercisesCompleted)),
      accuracyAvg: Math.max(0, Math.min(100, Number(patch.accuracyAvg.toFixed(1)))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordLearningSession(
  uid: string,
  session: Omit<LearningSessionRecord, 'id' | 'uid' | 'createdAt'>
): Promise<string> {
  assertValidId(uid);
  const sessionId = makeSafeId('sess');
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      uid,
      level: Math.max(0, Math.min(7, Math.trunc(session.level))),
      mode: session.mode,
      correctCount: Math.max(0, Math.min(500, Math.trunc(session.correctCount))),
      totalCount: Math.max(1, Math.min(500, Math.trunc(session.totalCount))),
      accuracy: Math.max(0, Math.min(100, Number(session.accuracy.toFixed(1)))),
      durationSeconds: Math.max(0, Math.min(86400, Math.trunc(session.durationSeconds))),
      createdAt: serverTimestamp(),
    });
    return sessionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserSessions(uid: string): Promise<LearningSessionRecord[]> {
  assertValidId(uid);
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningSessionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function issueCertificate(
  uid: string,
  cert: Omit<CertificateRecord, 'id' | 'uid' | 'issuedAt'>
): Promise<string> {
  assertValidId(uid);
  const certId = makeSafeId(`cert_lvl_${cert.level}`);
  const path = `users/${uid}/certificates/${certId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'certificates', certId), {
      uid,
      studentName: sanitizeText(cert.studentName, 80),
      level: Math.max(0, Math.min(7, Math.trunc(cert.level))),
      levelTitle: sanitizeText(cert.levelTitle, 120),
      accuracy: Math.max(0, Math.min(100, Number(cert.accuracy.toFixed(1)))),
      issuedAt: serverTimestamp(),
    });
    return certId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserCertificates(uid: string): Promise<CertificateRecord[]> {
  assertValidId(uid);
  const path = `users/${uid}/certificates`;
  try {
    const q = query(
      collection(db, 'users', uid, 'certificates'),
      where('uid', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CertificateRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Teacher & Classroom Operations ---
export async function fetchTeacherClassrooms(teacherId: string): Promise<ClassroomRecord[]> {
  assertValidId(teacherId);
  const path = 'classrooms';
  try {
    const q = query(
      collection(db, 'classrooms'),
      where('teacherId', '==', teacherId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClassroomRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createClassroom(
  teacherId: string,
  teacherName: string,
  name: string,
  level: CurriculumLevelId
): Promise<string> {
  assertValidId(teacherId);
  const id = makeSafeId('cls');
  const path = `classrooms/${id}`;
  try {
    await setDoc(doc(db, 'classrooms', id), {
      teacherId,
      teacherName: sanitizeText(teacherName, 80),
      name: sanitizeText(name, 100),
      level: Math.max(0, Math.min(7, Math.trunc(level))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteClassroom(classroomId: string): Promise<void> {
  assertValidId(classroomId);
  try {
    await deleteDoc(doc(db, 'classrooms', classroomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classrooms/${classroomId}`);
  }
}

export async function fetchClassroomStudents(
  classroomId: string,
  teacherId: string
): Promise<ClassroomStudentRecord[]> {
  assertValidId(classroomId);
  const path = `classrooms/${classroomId}/students`;
  try {
    const q = query(
      collection(db, 'classrooms', classroomId, 'students'),
      where('teacherId', '==', teacherId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ClassroomStudentRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addClassroomStudent(
  classroomId: string,
  teacherId: string,
  fullName: string,
  level: CurriculumLevelId,
  notes = ''
): Promise<string> {
  assertValidId(classroomId);
  assertValidId(teacherId);
  const id = makeSafeId('stu');
  const path = `classrooms/${classroomId}/students/${id}`;
  try {
    await setDoc(doc(db, 'classrooms', classroomId, 'students', id), {
      classroomId,
      teacherId,
      fullName: sanitizeText(fullName, 80),
      level: Math.max(0, Math.min(7, Math.trunc(level))),
      accuracyAvg: 0,
      completedExercises: 0,
      notes: (notes || '').trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClassroomStudent(
  classroomId: string,
  studentId: string,
  patch: {
    fullName: string;
    level: CurriculumLevelId;
    accuracyAvg: number;
    completedExercises: number;
    notes: string;
  }
): Promise<void> {
  assertValidId(classroomId);
  assertValidId(studentId);
  const path = `classrooms/${classroomId}/students/${studentId}`;
  try {
    await updateDoc(doc(db, 'classrooms', classroomId, 'students', studentId), {
      fullName: sanitizeText(patch.fullName, 80),
      level: Math.max(0, Math.min(7, Math.trunc(patch.level))),
      accuracyAvg: Math.max(0, Math.min(100, Number(patch.accuracyAvg))),
      completedExercises: Math.max(0, Math.trunc(patch.completedExercises)),
      notes: (patch.notes || '').trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClassroomStudent(classroomId: string, studentId: string): Promise<void> {
  assertValidId(classroomId);
  assertValidId(studentId);
  try {
    await deleteDoc(doc(db, 'classrooms', classroomId, 'students', studentId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `classrooms/${classroomId}/students/${studentId}`
    );
  }
}

export async function fetchClassroomAssignments(
  classroomId: string,
  teacherId: string
): Promise<ClassroomAssignmentRecord[]> {
  assertValidId(classroomId);
  const path = `classrooms/${classroomId}/assignments`;
  try {
    const q = query(
      collection(db, 'classrooms', classroomId, 'assignments'),
      where('teacherId', '==', teacherId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ClassroomAssignmentRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createClassroomAssignment(
  classroomId: string,
  teacherId: string,
  assignment: Omit<ClassroomAssignmentRecord, 'id' | 'classroomId' | 'teacherId' | 'createdAt'>
): Promise<string> {
  assertValidId(classroomId);
  assertValidId(teacherId);
  const id = makeSafeId('asg');
  const path = `classrooms/${classroomId}/assignments/${id}`;
  try {
    await setDoc(doc(db, 'classrooms', classroomId, 'assignments', id), {
      classroomId,
      teacherId,
      title: sanitizeText(assignment.title, 120),
      level: Math.max(0, Math.min(7, Math.trunc(assignment.level))),
      operation: assignment.operation,
      termsCount: Math.max(2, Math.min(15, Math.trunc(assignment.termsCount))),
      exerciseCount: Math.max(1, Math.min(200, Math.trunc(assignment.exerciseCount))),
      difficulty: assignment.difficulty,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Teacher Requests & Admin Operations ---
export async function submitTeacherRequest(
  uid: string,
  displayName: string,
  schoolName: string
): Promise<void> {
  assertValidId(uid);
  const path = `teacherRequests/${uid}`;
  try {
    await setDoc(doc(db, 'teacherRequests', uid), {
      uid,
      displayName: sanitizeText(displayName, 80),
      schoolName: sanitizeText(schoolName, 120),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchOwnTeacherRequest(uid: string): Promise<TeacherRequestRecord | null> {
  assertValidId(uid);
  const path = `teacherRequests/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'teacherRequests', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<TeacherRequestRecord, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function adminListAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserRole(targetUid: string, role: UserRole): Promise<void> {
  assertValidId(targetUid);
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminListTeacherRequests(): Promise<TeacherRequestRecord[]> {
  try {
    const q = query(collection(db, 'teacherRequests'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TeacherRequestRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teacherRequests');
  }
}

export async function adminResolveTeacherRequest(
  requestUid: string,
  decision: 'approved' | 'rejected'
): Promise<void> {
  assertValidId(requestUid);
  try {
    await updateDoc(doc(db, 'teacherRequests', requestUid), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
    if (decision === 'approved') {
      await updateDoc(doc(db, 'users', requestUid), {
        role: 'teacher',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teacherRequests/${requestUid}`);
  }
}
