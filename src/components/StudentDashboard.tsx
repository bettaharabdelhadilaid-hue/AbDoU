import React, { useState } from 'react';
import { Award, CheckCircle2, Printer, TrendingUp, Trophy } from 'lucide-react';
import { CURRICULUM_LEVELS } from '../engines/curriculumData';
import {
  CertificateRecord,
  LearningSessionRecord,
  UserProfile,
} from '../services/firestoreService';

interface StudentDashboardProps {
  profile: UserProfile;
  sessions: LearningSessionRecord[];
  certificates: CertificateRecord[];
  isCloudSynced: boolean;
  onUpdateDisplayName: (newName: string) => Promise<void>;
  onNavigate: (tab: 'soroban' | 'curriculum' | 'exercises' | 'flash' | 'worksheets') => void;
}

const MODE_LABELS: Record<LearningSessionRecord['mode'], string> = {
  practice: 'تدريب موجه',
  assessment: 'تقييم مستوى',
  flash_anzan: 'فلاش أنزان',
  mental: 'حساب ذهني',
};

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  profile,
  sessions,
  certificates,
  isCloudSynced,
  onUpdateDisplayName,
  onNavigate,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [selectedCert, setSelectedCert] = useState<CertificateRecord | null>(null);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    await onUpdateDisplayName(nameDraft.trim());
    setEditingName(false);
  };

  // Real computed achievements
  const achievements = [
    {
      id: 'first-session',
      title: 'الانطلاقة الأولى',
      desc: 'إتمام أول جلسة تدريبية على المنصة',
      unlocked: sessions.length >= 1,
    },
    {
      id: 'accuracy-90',
      title: 'دقة متقنة',
      desc: 'تحقيق دقة 90% فأكثر في أي جلسة',
      unlocked: sessions.some((s) => s.accuracy >= 90),
    },
    {
      id: 'flash-master',
      title: 'متدرب الفلاش أنزان',
      desc: 'إكمال جلسة فلاش أنزان بنجاح',
      unlocked: sessions.some((s) => s.mode === 'flash_anzan' && s.correctCount > 0),
    },
    {
      id: 'fifty-ops',
      title: 'مثابرة حسابية',
      desc: 'إنجاز 50 تمريناً أو أكثر',
      unlocked: profile.exercisesCompleted >= 50,
    },
    {
      id: 'certified',
      title: 'حامل شهادة السوروبان',
      desc: 'اجتياز تقييم مستوى والحصول على شهادة',
      unlocked: certificates.length >= 1,
    },
  ];

  // Chart data (last 10 sessions chronological)
  const chartSessions = [...sessions].slice(0, 10).reverse();

  return (
    <div className="space-y-6">
      {/* Top Profile & KPI Strip */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-neutral-200">
          <div>
            {editingName ? (
              <form onSubmit={handleSaveName} className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-neutral-300 rounded-lg bg-neutral-50"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold bg-red-700 text-white rounded-lg"
                >
                  حفظ
                </button>
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="px-3 py-1.5 text-xs text-neutral-600"
                >
                  إلغاء
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-3">
                <h2 className="font-display text-2xl font-bold text-neutral-900">
                  {profile.displayName}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(profile.displayName);
                    setEditingName(true);
                  }}
                  className="text-xs text-red-700 hover:underline font-medium"
                >
                  تعديل الاسم
                </button>
              </div>
            )}
            <p className="text-xs text-neutral-500 mt-1">
              الدور: {profile.role === 'admin' ? 'مدير النظام' : profile.role === 'teacher' ? 'معلم' : 'طالب'} ·{' '}
              {isCloudSynced ? 'مزامنة سحابية مفعّلة' : 'حفظ محلي (سجّل الدخول للمزامنة السحابية)'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('curriculum')}
              className="px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 transition-colors"
            >
              متابعة المنهج
            </button>
            <button
              type="button"
              onClick={() => onNavigate('flash')}
              className="px-4 py-2 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 transition-colors"
            >
              جلسة فلاش أنزان
            </button>
          </div>
        </div>

        {/* 4-column KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
          <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg">
            <div className="text-xs text-neutral-500">المستوى الحالي</div>
            <div className="font-mono-math tabular-nums text-2xl font-bold text-neutral-900 mt-1">
              {profile.currentLevel} / 7
            </div>
            <div className="text-[11px] text-neutral-600 mt-1 truncate">
              {CURRICULUM_LEVELS[profile.currentLevel]?.title}
            </div>
          </div>

          <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg">
            <div className="text-xs text-neutral-500">معدل الدقة</div>
            <div className="font-mono-math tabular-nums text-2xl font-bold text-red-700 mt-1">
              {profile.accuracyAvg}%
            </div>
            <div className="text-[11px] text-neutral-600 mt-1">عبر جميع الجلسات</div>
          </div>

          <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg">
            <div className="text-xs text-neutral-500">التمارين المنجزة</div>
            <div className="font-mono-math tabular-nums text-2xl font-bold text-neutral-900 mt-1">
              {profile.exercisesCompleted}
            </div>
            <div className="text-[11px] text-neutral-600 mt-1">عملية حسابية</div>
          </div>

          <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg">
            <div className="text-xs text-neutral-500">النقاط والشهادات</div>
            <div className="font-mono-math tabular-nums text-2xl font-bold text-neutral-900 mt-1">
              {profile.totalPoints}
            </div>
            <div className="text-[11px] text-neutral-600 mt-1">
              <span className="font-mono-math">{certificates.length}</span> شهادة صادرة
            </div>
          </div>
        </div>
      </div>

      {/* Progress Chart & Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Accuracy Chart */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-700" />
              <h3 className="font-display text-base font-bold text-neutral-900">
                منحنى تطور الدقة (آخر 10 جلسات)
              </h3>
            </div>
          </div>

          {chartSessions.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-500">
              أكمل تمارين في المنهج أو الفلاش أنزان لعرض منحنى التطور البياني.
            </div>
          ) : (
            <div className="mt-4" dir="ltr">
              <svg viewBox="0 0 500 180" className="w-full h-44 overflow-visible">
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = 150 - (tick / 100) * 120;
                  return (
                    <g key={tick}>
                      <line x1="35" x2="485" y1={y} y2={y} stroke="#E5E7EB" strokeWidth="1" />
                      <text x="28" y={y + 3} textAnchor="end" fontSize="10" fill="#6B7280">
                        {tick}%
                      </text>
                    </g>
                  );
                })}
                {chartSessions.map((s, idx) => {
                  const barW = Math.min(34, 420 / chartSessions.length - 8);
                  const stepX = 430 / Math.max(1, chartSessions.length);
                  const x = 45 + idx * stepX;
                  const h = Math.max(4, (s.accuracy / 100) * 120);
                  const y = 150 - h;
                  return (
                    <g key={s.id}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="4"
                        fill={s.accuracy >= 80 ? '#C81E1E' : '#4B5563'}
                      />
                      <text
                        x={x + barW / 2}
                        y={y - 5}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="#111827"
                      >
                        {Math.round(s.accuracy)}%
                      </text>
                      <text
                        x={x + barW / 2}
                        y="166"
                        textAnchor="middle"
                        fontSize="9"
                        fill="#6B7280"
                      >
                        #{idx + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Achievements */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center gap-2 pb-3 border-b border-neutral-200">
            <Trophy className="w-4 h-4 text-red-700" />
            <h3 className="font-display text-base font-bold text-neutral-900">الإنجازات</h3>
          </div>
          <div className="divide-y divide-neutral-100 mt-2">
            {achievements.map((ach) => (
              <div key={ach.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div
                    className={`text-xs font-bold ${
                      ach.unlocked ? 'text-neutral-900' : 'text-neutral-400'
                    }`}
                  >
                    {ach.title}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5">{ach.desc}</div>
                </div>
                <span
                  className={`text-xs font-semibold inline-flex items-center gap-1 shrink-0 ${
                    ach.unlocked ? 'text-emerald-700' : 'text-neutral-400'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {ach.unlocked ? 'مكتسب' : 'قيد التقدم'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Certificates & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Certificates */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center gap-2 pb-3 border-b border-neutral-200">
            <Award className="w-4 h-4 text-red-700" />
            <h3 className="font-display text-base font-bold text-neutral-900">
              الشهادات المعتمدة
            </h3>
          </div>
          {certificates.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center">
              اجتز التقييم النهائي لأي مستوى في المنهج للحصول على شهادتك المطبوعة.
            </p>
          ) : (
            <div className="space-y-3 mt-3">
              {certificates.map((cert) => (
                <div
                  key={cert.id}
                  className="p-3.5 rounded-lg border border-neutral-200 bg-neutral-50 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-neutral-900">
                      شهادة المستوى <span className="font-mono-math">{cert.level}</span> —{' '}
                      {cert.levelTitle}
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">
                      الدقة: <span className="font-mono-math">{cert.accuracy}%</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCert(cert)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-neutral-300 rounded-lg hover:bg-neutral-100"
                  >
                    <Printer className="w-3.5 h-3.5 text-red-700" />
                    معاينة
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Session History Table */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-5">
          <h3 className="font-display text-base font-bold text-neutral-900 pb-3 border-b border-neutral-200">
            سجل الجلسات التدريبية
          </h3>
          {sessions.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center">لا توجد جلسات مسجلة حتى الآن.</p>
          ) : (
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2 font-semibold">النمط</th>
                    <th className="py-2 font-semibold">المستوى</th>
                    <th className="py-2 font-semibold">النتيجة</th>
                    <th className="py-2 font-semibold">الدقة</th>
                    <th className="py-2 font-semibold">المدة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {sessions.slice(0, 12).map((s) => (
                    <tr key={s.id} className="hover:bg-neutral-50">
                      <td className="py-2.5 font-medium text-neutral-900">
                        {MODE_LABELS[s.mode]}
                      </td>
                      <td className="py-2.5 font-mono-math">L{s.level}</td>
                      <td className="py-2.5 font-mono-math">
                        {s.correctCount} / {s.totalCount}
                      </td>
                      <td className="py-2.5 font-mono-math font-bold text-red-700">
                        {s.accuracy}%
                      </td>
                      <td className="py-2.5 font-mono-math text-neutral-500">
                        {s.durationSeconds}s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Printable Certificate Modal */}
      {selectedCert && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4">
            <div className="print-only-sheet border-4 border-double border-red-700 p-8 text-center space-y-4 rounded-lg">
              <div className="text-xs font-mono-math tracking-widest text-red-700 font-bold">
                SOROBAN MASTER PRO
              </div>
              <h2 className="font-display text-3xl font-bold text-neutral-900">
                شهادة إتمام مستوى
              </h2>
              <p className="text-sm text-neutral-600">تشهد منصة SOROBAN MASTER PRO بأن المتدرب</p>
              <div className="font-display text-2xl font-bold text-red-700">
                {selectedCert.studentName}
              </div>
              <p className="text-sm text-neutral-700">
                قد أتم بنجاح متطلبات{' '}
                <strong>
                  المستوى <span className="font-mono-math">{selectedCert.level}</span>:{' '}
                  {selectedCert.levelTitle}
                </strong>{' '}
                بنسبة دقة{' '}
                <strong className="font-mono-math">{selectedCert.accuracy}%</strong>.
              </p>
              <div className="pt-6 flex justify-between text-xs text-neutral-500 border-t border-neutral-200">
                <span>التاريخ: {new Date().toISOString().slice(0, 10)}</span>
                <span>الاعتماد الأكاديمي: SOROBAN MASTER PRO</span>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg"
              >
                <Printer className="w-3.5 h-3.5" />
                طباعة الشهادة
              </button>
              <button
                type="button"
                onClick={() => setSelectedCert(null)}
                className="px-4 py-2 bg-neutral-100 text-neutral-800 text-xs font-semibold rounded-lg"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
