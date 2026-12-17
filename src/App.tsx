import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { LogIn, LogOut, Menu, X } from 'lucide-react';
import { CurriculumModule } from './components/CurriculumModule';
import { ExerciseCenter } from './components/ExerciseCenter';
import { FlashAnzanModule } from './components/FlashAnzanModule';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { SorobanBoard } from './components/SorobanBoard';
import { StudentDashboard } from './components/StudentDashboard';
import { TeacherAdminDashboard } from './components/TeacherAdminDashboard';
import { WorksheetGenerator } from './components/WorksheetGenerator';
import { CurriculumLevelId } from './engines/exerciseGenerator';
import { auth, signInWithGoogle, signOutUser, testConnection } from './firebase';
import {
  CertificateRecord,
  ensureUserProfile,
  fetchUserCertificates,
  fetchUserSessions,
  issueCertificate,
  LearningSessionRecord,
  recordLearningSession,
  updateOwnProfileProgress,
  UserProfile,
} from './services/firestoreService';

type AppTab =
  | 'dashboard'
  | 'soroban'
  | 'curriculum'
  | 'exercises'
  | 'flash'
  | 'worksheets'
  | 'teacher';

const LOCAL_PROFILE_KEY = 'soroban_local_profile_v1';
const LOCAL_SESSIONS_KEY = 'soroban_local_sessions_v1';
const LOCAL_CERTS_KEY = 'soroban_local_certs_v1';

const DEFAULT_GUEST_PROFILE: UserProfile = {
  uid: 'guest_local',
  displayName: 'متدرب السوروبان',
  role: 'student',
  currentLevel: 0,
  totalPoints: 0,
  exercisesCompleted: 0,
  accuracyAvg: 0,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : DEFAULT_GUEST_PROFILE;
    } catch {
      return DEFAULT_GUEST_PROFILE;
    }
  });
  const [sessions, setSessions] = useState<LearningSessionRecord[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
      return raw ? (JSON.parse(raw) as LearningSessionRecord[]) : [];
    } catch {
      return [];
    }
  });
  const [certificates, setCertificates] = useState<CertificateRecord[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_CERTS_KEY);
      return raw ? (JSON.parse(raw) as CertificateRecord[]) : [];
    } catch {
      return [];
    }
  });

  // Prefill for Worksheet Generator when launched from Teacher Dashboard
  const [worksheetPrefill, setWorksheetPrefill] = useState<{
    studentName: string;
    level: CurriculumLevelId;
  }>({ studentName: '', level: 1 });

  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const prof = await ensureUserProfile(user);
          setProfile(prof);
          const [sessList, certList] = await Promise.all([
            fetchUserSessions(user.uid),
            fetchUserCertificates(user.uid),
          ]);
          setSessions(sessList);
          setCertificates(certList);
        } catch (err) {
          console.error(err);
        }
      } else {
        try {
          const rawP = localStorage.getItem(LOCAL_PROFILE_KEY);
          const rawS = localStorage.getItem(LOCAL_SESSIONS_KEY);
          const rawC = localStorage.getItem(LOCAL_CERTS_KEY);
          setProfile(rawP ? JSON.parse(rawP) : DEFAULT_GUEST_PROFILE);
          setSessions(rawS ? JSON.parse(rawS) : []);
          setCertificates(rawC ? JSON.parse(rawC) : []);
        } catch {
          setProfile(DEFAULT_GUEST_PROFILE);
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const persistLocal = (
    nextProfile: UserProfile,
    nextSessions: LearningSessionRecord[],
    nextCerts: CertificateRecord[]
  ) => {
    try {
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(nextProfile));
      localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(nextSessions));
      localStorage.setItem(LOCAL_CERTS_KEY, JSON.stringify(nextCerts));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleRecordSession = async (payload: {
    level: CurriculumLevelId;
    mode: 'practice' | 'assessment' | 'flash_anzan' | 'mental';
    correctCount: number;
    totalCount: number;
    accuracy: number;
    durationSeconds: number;
    passedAssessment?: boolean;
    levelTitle?: string;
  }) => {
    const newSession: LearningSessionRecord = {
      id: `local_${Date.now()}`,
      uid: profile.uid,
      level: payload.level,
      mode: payload.mode,
      correctCount: payload.correctCount,
      totalCount: payload.totalCount,
      accuracy: payload.accuracy,
      durationSeconds: payload.durationSeconds,
    };

    const nextSessions = [newSession, ...sessions];
    const totalCompleted = profile.exercisesCompleted + payload.totalCount;
    const totalCorrectWeighted =
      (profile.accuracyAvg / 100) * profile.exercisesCompleted + payload.correctCount;
    const nextAccuracy =
      totalCompleted > 0
        ? Math.round((totalCorrectWeighted / totalCompleted) * 1000) / 10
        : payload.accuracy;
    const pointsEarned = payload.correctCount * 10 + (payload.passedAssessment ? 50 : 0);
    const nextLevel =
      payload.passedAssessment && payload.level >= profile.currentLevel && payload.level < 7
        ? ((payload.level + 1) as CurriculumLevelId)
        : profile.currentLevel;

    const nextProfile: UserProfile = {
      ...profile,
      currentLevel: nextLevel,
      totalPoints: profile.totalPoints + pointsEarned,
      exercisesCompleted: totalCompleted,
      accuracyAvg: nextAccuracy,
    };

    let nextCerts = certificates;
    if (payload.passedAssessment && payload.levelTitle) {
      const cert: CertificateRecord = {
        id: `cert_${Date.now()}`,
        uid: profile.uid,
        studentName: profile.displayName,
        level: payload.level,
        levelTitle: payload.levelTitle,
        accuracy: payload.accuracy,
      };
      nextCerts = [cert, ...certificates];
    }

    setSessions(nextSessions);
    setProfile(nextProfile);
    setCertificates(nextCerts);

    if (firebaseUser) {
      await recordLearningSession(firebaseUser.uid, {
        level: payload.level,
        mode: payload.mode,
        correctCount: payload.correctCount,
        totalCount: payload.totalCount,
        accuracy: payload.accuracy,
        durationSeconds: payload.durationSeconds,
      });
      await updateOwnProfileProgress(firebaseUser.uid, {
        displayName: nextProfile.displayName,
        currentLevel: nextProfile.currentLevel,
        totalPoints: nextProfile.totalPoints,
        exercisesCompleted: nextProfile.exercisesCompleted,
        accuracyAvg: nextProfile.accuracyAvg,
      });
      if (payload.passedAssessment && payload.levelTitle) {
        await issueCertificate(firebaseUser.uid, {
          studentName: profile.displayName,
          level: payload.level,
          levelTitle: payload.levelTitle,
          accuracy: payload.accuracy,
        });
      }
    } else {
      persistLocal(nextProfile, nextSessions, nextCerts);
    }
  };

  const handleUpdateDisplayName = async (newName: string) => {
    const nextProfile = { ...profile, displayName: newName };
    setProfile(nextProfile);
    if (firebaseUser) {
      await updateOwnProfileProgress(firebaseUser.uid, {
        displayName: newName,
        currentLevel: nextProfile.currentLevel,
        totalPoints: nextProfile.totalPoints,
        exercisesCompleted: nextProfile.exercisesCompleted,
        accuracyAvg: nextProfile.accuracyAvg,
      });
    } else {
      persistLocal(nextProfile, sessions, certificates);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    }
  };

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'dashboard', label: 'لوحة التحكم' },
    { id: 'soroban', label: 'المعداد' },
    { id: 'curriculum', label: 'المنهج' },
    { id: 'exercises', label: 'التمارين' },
    { id: 'flash', label: 'فلاش أنزان' },
    { id: 'worksheets', label: 'أوراق العمل' },
    { id: 'teacher', label: 'المعلم والإدارة' },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 flex flex-col">
      {/* Three-Zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-40 bg-white border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 text-right whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/icon.svg"
              alt="شعار SOROBAN MASTER PRO"
              className="w-8 h-8 rounded-lg"
            />
            <span
              title="Beautiful Generation Development (BGD)"
              className="flex flex-col leading-tight"
            >
              <span className="font-mono-math text-sm sm:text-base font-bold tracking-tight text-neutral-900">
                <span className="text-red-700">BGD</span> · SOROBAN{' '}
                <span className="text-red-700">MASTER PRO</span>
              </span>
              <span className="text-[10px] font-mono-math font-semibold tracking-wide text-neutral-500 uppercase">
                Beautiful Generation Development
              </span>
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-neutral-600">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'text-red-700 border-red-700 font-bold'
                    : 'border-transparent hover:text-neutral-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Auth Action + Mobile Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />

            {authReady && firebaseUser ? (
              <button
                type="button"
                onClick={() => signOutUser()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-800 bg-neutral-100 border border-neutral-300 rounded-lg hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 text-red-700" />
                خروج
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                دخول Google
              </button>
            )}

            <button
              type="button"
              aria-label="فتح القائمة"
              onClick={() => setMobileNavOpen((o) => !o)}
              className="lg:hidden p-2 rounded-lg border border-neutral-200 text-neutral-700"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileNavOpen && (
          <nav className="lg:hidden border-t border-neutral-200 bg-white px-4 py-3 grid grid-cols-2 gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`px-3 py-2.5 rounded-lg text-xs font-semibold text-right ${
                  activeTab === item.id
                    ? 'bg-red-700 text-white'
                    : 'bg-neutral-50 text-neutral-800 hover:bg-neutral-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {authError && (
        <div className="no-print max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {authError}
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <StudentDashboard
              profile={profile}
              sessions={sessions}
              certificates={certificates}
              isCloudSynced={!!firebaseUser}
              onUpdateDisplayName={handleUpdateDisplayName}
              onNavigate={(tab) => setActiveTab(tab)}
            />

            {/* Quick Access Grid to Platform Modules */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('soroban')}
                className="bg-white border border-neutral-200 hover:border-red-300 rounded-xl p-5 text-right transition-colors"
              >
                <div className="text-xs text-red-700 font-semibold">محاكي تفاعلي</div>
                <div className="font-display text-base font-bold text-neutral-900 mt-1">
                  معداد السوروبان الياباني
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  تدريب حر مع تمثيل الأعداد، التراجع، ووضع التخيل الذهني.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('exercises')}
                className="bg-white border border-neutral-200 hover:border-red-300 rounded-xl p-5 text-right transition-colors"
              >
                <div className="text-xs text-red-700 font-semibold">توليد ذكي ومضبوط</div>
                <div className="font-display text-base font-bold text-neutral-900 mt-1">
                  مركز التمارين المخصصة
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  تمارين مبتدئة ومتقدمة محققة خطوة بخطوة مع تصحيح فوري.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('worksheets')}
                className="bg-white border border-neutral-200 hover:border-red-300 rounded-xl p-5 text-right transition-colors"
              >
                <div className="text-xs text-red-700 font-semibold">طباعة وتصدير PDF</div>
                <div className="font-display text-base font-bold text-neutral-900 mt-1">
                  أوراق العمل A4
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  إنشاء أوراق 60 عملية و 10×5 وأعمدة A-D مع مفتاح الإجابة.
                </p>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'soroban' && <SorobanBoard columnsCount={9} />}

        {activeTab === 'curriculum' && (
          <CurriculumModule
            currentUserLevel={profile.currentLevel}
            onSessionComplete={(p) => handleRecordSession(p)}
          />
        )}

        {activeTab === 'exercises' && (
          <ExerciseCenter onSessionComplete={(p) => handleRecordSession(p)} />
        )}

        {activeTab === 'flash' && (
          <FlashAnzanModule
            onSessionComplete={(p) =>
              handleRecordSession({
                level: 6,
                mode: 'flash_anzan',
                ...p,
              })
            }
          />
        )}

        {activeTab === 'worksheets' && (
          <WorksheetGenerator
            defaultStudentName={worksheetPrefill.studentName}
            defaultTeacherName={profile.role !== 'student' ? profile.displayName : ''}
            defaultLevel={worksheetPrefill.level}
          />
        )}

        {activeTab === 'teacher' && (
          <TeacherAdminDashboard
            profile={profile}
            isCloudSignedIn={!!firebaseUser}
            onOpenWorksheetForStudent={(studentName, level) => {
              setWorksheetPrefill({ studentName, level });
              setActiveTab('worksheets');
            }}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-neutral-200 bg-white py-5 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
          <span>SOROBAN MASTER PRO — منصة تعليم السوروبان الياباني والحساب الذهني</span>
          <span className="font-mono-math">0 1 2 3 4 5 6 7 8 9</span>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
