import React, { useState } from 'react';
import { Award, CheckCircle2, Play, XCircle } from 'lucide-react';
import { CURRICULUM_LEVELS, CurriculumLevel, LessonExample } from '../engines/curriculumData';
import {
  CurriculumLevelId,
  GeneratedExercise,
  generateExercises,
} from '../engines/exerciseGenerator';
import { generateSorobanSteps, SorobanStep } from '../engines/sorobanEngine';
import { SorobanBoard } from './SorobanBoard';

interface CurriculumModuleProps {
  currentUserLevel: CurriculumLevelId;
  onSessionComplete: (payload: {
    level: CurriculumLevelId;
    mode: 'practice' | 'assessment';
    correctCount: number;
    totalCount: number;
    accuracy: number;
    durationSeconds: number;
    passedAssessment: boolean;
    levelTitle: string;
  }) => Promise<void>;
}

export const CurriculumModule: React.FC<CurriculumModuleProps> = ({
  currentUserLevel,
  onSessionComplete,
}) => {
  const [selectedLevelId, setSelectedLevelId] = useState<CurriculumLevelId>(currentUserLevel);
  const [activeExample, setActiveExample] = useState<LessonExample | null>(
    CURRICULUM_LEVELS[0].lessons[0].examples[0]
  );
  const [guidedSteps, setGuidedSteps] = useState<SorobanStep[]>(() => {
    const ex = CURRICULUM_LEVELS[0].lessons[0].examples[0];
    return generateSorobanSteps(ex.startValue, ex.operations, 7);
  });

  // Assessment / Practice Runner state
  const [runMode, setRunMode] = useState<'none' | 'practice' | 'assessment'>('none');
  const [exercises, setExercises] = useState<GeneratedExercise[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [startTime, setStartTime] = useState<number>(0);
  const [resultSummary, setResultSummary] = useState<{
    correct: number;
    total: number;
    accuracy: number;
    passed: boolean;
  } | null>(null);

  const level: CurriculumLevel =
    CURRICULUM_LEVELS.find((l) => l.id === selectedLevelId) || CURRICULUM_LEVELS[0];

  const handleSelectLevel = (id: CurriculumLevelId) => {
    setSelectedLevelId(id);
    setRunMode('none');
    setSubmitted(false);
    setResultSummary(null);
    const lvl = CURRICULUM_LEVELS.find((l) => l.id === id);
    if (lvl && lvl.lessons[0]?.examples[0]) {
      const ex = lvl.lessons[0].examples[0];
      setActiveExample(ex);
      setGuidedSteps(generateSorobanSteps(ex.startValue, ex.operations, 7));
    }
  };

  const handleRunExample = (ex: LessonExample) => {
    setActiveExample(ex);
    setGuidedSteps(generateSorobanSteps(ex.startValue, ex.operations, 7));
  };

  const startRunner = (mode: 'practice' | 'assessment') => {
    const cfg = mode === 'practice' ? level.practiceConfig : level.assessmentConfig;
    const res = generateExercises(cfg);
    if (res.error || res.exercises.length === 0) return;
    setExercises(res.exercises);
    setAnswers({});
    setSubmitted(false);
    setResultSummary(null);
    setRunMode(mode);
    setStartTime(Date.now());
  };

  const handleSubmitRunner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted) return;
    let correct = 0;
    for (const ex of exercises) {
      const val = Number((answers[ex.id] || '').trim());
      if (!Number.isNaN(val) && answers[ex.id]?.trim() !== '' && val === ex.answer) {
        correct++;
      }
    }
    const total = exercises.length;
    const accuracy = Math.round((correct / total) * 1000) / 10;
    const durationSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const passed = runMode === 'assessment' && accuracy >= level.passingScore;

    setSubmitted(true);
    setResultSummary({ correct, total, accuracy, passed });

    await onSessionComplete({
      level: level.id,
      mode: runMode === 'assessment' ? 'assessment' : 'practice',
      correctCount: correct,
      totalCount: total,
      accuracy,
      durationSeconds,
      passedAssessment: passed,
      levelTitle: level.title,
    });
  };

  return (
    <div className="space-y-6">
      {/* Level Selector Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-neutral-900">
              المنهج التعليمي المتدرج (المستويات 0 – 7)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              مستواك الحالي: المستوى{' '}
              <span className="font-mono-math font-bold text-red-700">{currentUserLevel}</span> ·
              درجة النجاح في التقييم النهائي:{' '}
              <span className="font-mono-math font-bold">{level.passingScore}%</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {CURRICULUM_LEVELS.map((lvl) => {
            const isSelected = lvl.id === selectedLevelId;
            const isUnlocked = lvl.id <= currentUserLevel;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => handleSelectLevel(lvl.id)}
                className={`p-3 rounded-lg border text-right transition-colors ${
                  isSelected
                    ? 'bg-red-700 text-white border-red-700'
                    : isUnlocked
                      ? 'bg-neutral-50 text-neutral-900 border-neutral-200 hover:bg-neutral-100'
                      : 'bg-white text-neutral-500 border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                <div className="font-mono-math text-xs font-bold opacity-80">L{lvl.id}</div>
                <div className="text-xs font-semibold truncate mt-0.5">{lvl.code}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Level Detail + Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Right Concept & Lesson Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-5">
            <div className="text-xs text-red-700 font-semibold mb-1">
              {level.code} · درجة الاجتياز {level.passingScore}%
            </div>
            <h3 className="font-display text-lg font-bold text-neutral-900">{level.title}</h3>
            <p className="text-xs text-neutral-500 mt-1">{level.subtitle}</p>
            <p className="text-sm text-neutral-700 mt-3 leading-relaxed">{level.summary}</p>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startRunner('practice')}
                className="px-4 py-2 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 transition-colors"
              >
                تدريب مستقل ({level.practiceConfig.count} تمريناً)
              </button>
              <button
                type="button"
                onClick={() => startRunner('assessment')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 transition-colors"
              >
                <Award className="w-3.5 h-3.5" />
                التقييم النهائي للمستوى
              </button>
            </div>
          </div>

          {/* Lessons List */}
          <div className="space-y-3">
            {level.lessons.map((lesson) => (
              <div
                key={lesson.id}
                className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2.5"
              >
                <div className="text-xs text-neutral-500 font-mono-math">{lesson.id}</div>
                <h4 className="font-display text-base font-bold text-neutral-900">{lesson.title}</h4>
                <p className="text-xs text-neutral-600">{lesson.objective}</p>
                <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3 text-xs text-neutral-800">
                  <strong className="text-red-700">القاعدة الذهبية: </strong>
                  {lesson.keyRule}
                </div>

                <div className="pt-1 space-y-2">
                  {lesson.examples.map((ex, i) => {
                    const isActive = activeExample?.title === ex.title;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleRunExample(ex)}
                        className={`w-full text-right p-3 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-red-50 border-red-300 text-neutral-900'
                            : 'bg-white border-neutral-200 hover:bg-neutral-50 text-neutral-700'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold">{ex.title}</div>
                          <div className="text-[11px] text-neutral-500 mt-0.5">{ex.description}</div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0">
                          <Play className="w-3.5 h-3.5" />
                          عرض
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Stage: Soroban Guided Demo OR Practice/Assessment Runner */}
        <div className="lg:col-span-7 space-y-4">
          <SorobanBoard
            columnsCount={7}
            guidedSteps={guidedSteps}
            compact
            allowMentalMask={level.id >= 5}
            title={`العرض التفاعلي — ${activeExample?.title || level.title}`}
          />

          {runMode !== 'none' && (
            <form
              onSubmit={handleSubmitRunner}
              className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200">
                <div>
                  <h4 className="font-display text-base font-bold text-neutral-900">
                    {runMode === 'assessment'
                      ? `التقييم النهائي — ${level.code}`
                      : `تمارين التدريب — ${level.code}`}
                  </h4>
                  <p className="text-xs text-neutral-500">
                    أدخل الناتج بالأرقام اللاتينية (0-9) ثم اضغط تصحيح
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRunMode('none')}
                  className="text-xs font-semibold text-neutral-500 hover:text-neutral-900"
                >
                  إغلاق
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {exercises.map((ex, idx) => {
                  const userStr = (answers[ex.id] || '').trim();
                  const isCorrect =
                    submitted && userStr !== '' && Number(userStr) === ex.answer;
                  const expression =
                    ex.kind === 'mul' || ex.kind === 'div'
                      ? `${ex.startValue} ${ex.terms[0].op} ${ex.terms[0].value}`
                      : [
                          `${ex.startValue}`,
                          ...ex.terms.map((t) => `${t.op} ${t.value}`),
                        ].join(' ');

                  return (
                    <div
                      key={ex.id}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                        submitted
                          ? isCorrect
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-red-50 border-red-300'
                          : 'bg-neutral-50 border-neutral-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-neutral-400 font-mono-math">
                          #{idx + 1}
                        </span>
                        <span className="font-mono-math text-sm font-bold text-neutral-900">
                          {expression} =
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={submitted}
                          value={answers[ex.id] || ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [ex.id]: e.target.value.replace(/[^0-9-]/g, ''),
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 text-center font-mono-math text-sm font-bold bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-red-700"
                        />
                        {submitted && (
                          <span className="text-xs font-semibold flex items-center gap-1">
                            {isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <>
                                <XCircle className="w-4 h-4 text-red-600" />
                                <span className="font-mono-math text-red-700">{ex.answer}</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {resultSummary && (
                <div
                  className={`p-4 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
                    resultSummary.passed
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-neutral-100 border-neutral-300 text-neutral-900'
                  }`}
                >
                  <div className="text-sm font-semibold">
                    النتيجة:{' '}
                    <span className="font-mono-math">
                      {resultSummary.correct} / {resultSummary.total}
                    </span>{' '}
                    · الدقة:{' '}
                    <span className="font-mono-math">{resultSummary.accuracy}%</span>
                    {runMode === 'assessment' && (
                      <span className="mr-2">
                        —{' '}
                        {resultSummary.passed
                          ? 'مبروك! تم اجتياز المستوى وإصدار الشهادة'
                          : `يتطلب الاجتياز ${level.passingScore}% فأكثر`}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                {!submitted ? (
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 transition-colors"
                  >
                    تصحيح الإجابات وحفظ التقدم
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => startRunner(runMode)}
                    className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors"
                  >
                    محاولة جديدة
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
