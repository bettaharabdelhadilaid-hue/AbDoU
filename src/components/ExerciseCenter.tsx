import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import {
  CurriculumLevelId,
  DifficultyMode,
  ExerciseConfig,
  GeneratedExercise,
  generateExercises,
  OperationMode,
} from '../engines/exerciseGenerator';
import { FLASH_LEVEL_CATALOG, FlashRuleMode } from '../engines/flashAnzanEngine';
import { SorobanBoard } from './SorobanBoard';

interface ExerciseCenterProps {
  onSessionComplete: (payload: {
    level: CurriculumLevelId;
    mode: 'practice' | 'mental';
    correctCount: number;
    totalCount: number;
    accuracy: number;
    durationSeconds: number;
  }) => Promise<void>;
}

export const ExerciseCenter: React.FC<ExerciseCenterProps> = ({ onSessionComplete }) => {
  const [ruleMode, setRuleMode] = useState<FlashRuleMode>('simple_direct');
  const [config, setConfig] = useState<ExerciseConfig>({
    level: 1,
    operation: 'mixed',
    count: 10,
    termsCount: 3,
    minValue: 1,
    maxValue: 9,
    allowCarry: false,
    allowBorrow: false,
    allowFiveComplement: false,
    difficulty: 'beginner',
    timeLimitSeconds: 180,
  });

  const [exercises, setExercises] = useState<GeneratedExercise[]>([]);
  const [genError, setGenError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showSorobanHelper, setShowSorobanHelper] = useState(true);
  const [boardVal, setBoardVal] = useState(0);
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(180);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [scoreStats, setScoreStats] = useState<{
    correct: number;
    total: number;
    accuracy: number;
  } | null>(null);

  const handleGenerate = (overrideConfig?: ExerciseConfig) => {
    const activeCfg = overrideConfig || config;
    const res = generateExercises(activeCfg);
    if (res.error) {
      setGenError(res.error);
      setExercises([]);
      return;
    }
    setGenError(null);
    setExercises(res.exercises);
    setAnswers({});
    setSubmitted(false);
    setScoreStats(null);
    setStartedAt(Date.now());
    setSecondsLeft(activeCfg.timeLimitSeconds || 180);
    setActiveExerciseId(res.exercises[0]?.id || null);
  };

  useEffect(() => {
    handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (submitted || exercises.length === 0 || !config.timeLimitSeconds) return;
    if (secondsLeft <= 0) {
      handleSubmit();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted, exercises.length, secondsLeft]);

  const handleSelectRulePreset = (mode: FlashRuleMode) => {
    const def = FLASH_LEVEL_CATALOG.find((l) => l.id === mode);
    if (!def) return;
    setRuleMode(mode);
    const nextCfg: ExerciseConfig = {
      ...config,
      level: def.level,
      difficulty: def.difficulty,
      allowFiveComplement: def.allowFiveComplement,
      allowCarry: def.allowCarry,
      allowBorrow: def.allowBorrow,
      operation: config.operation === 'mul' || config.operation === 'div' ? 'mixed' : config.operation,
    };
    setConfig(nextCfg);
    handleGenerate(nextCfg);
  };

  const handleDifficultyChange = (diff: DifficultyMode) => {
    if (diff === 'beginner') {
      setRuleMode('simple_direct');
      setConfig((c) => ({
        ...c,
        difficulty: diff,
        level: c.level > 1 ? 1 : c.level,
        allowCarry: false,
        allowBorrow: false,
        allowFiveComplement: false,
      }));
    } else if (diff === 'intermediate') {
      setRuleMode('five_complement');
      setConfig((c) => ({
        ...c,
        difficulty: diff,
        level: c.level < 2 ? 2 : c.level,
        allowCarry: false,
        allowBorrow: false,
        allowFiveComplement: true,
      }));
    } else {
      setRuleMode('compound_all');
      setConfig((c) => ({
        ...c,
        difficulty: diff,
        level: c.level < 3 ? 3 : c.level,
        allowFiveComplement: true,
        allowCarry: true,
        allowBorrow: true,
      }));
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitted || exercises.length === 0) return;

    let correct = 0;
    for (const ex of exercises) {
      const raw = (answers[ex.id] || '').trim();
      if (raw !== '' && Number(raw) === ex.answer) {
        correct++;
      }
    }
    const total = exercises.length;
    const accuracy = Math.round((correct / total) * 1000) / 10;
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

    setSubmitted(true);
    setScoreStats({ correct, total, accuracy });

    await onSessionComplete({
      level: config.level,
      mode: showSorobanHelper ? 'practice' : 'mental',
      correctCount: correct,
      totalCount: total,
      accuracy,
      durationSeconds,
    });
  };

  return (
    <div className="space-y-6">
      {/* Configuration Card */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200">
          <div>
            <h2 className="font-display text-xl font-bold text-neutral-900">
              مولّد التمارين الذكي
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              يتحقق المحرك رياضياً من كل خطوة وسيطة قبل عرض التمرين، مع دعم البسيط والمركب أصدقاء 5
              وأصدقاء 10
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGenerate()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            توليد مجموعة تمارين جديدة
          </button>
        </div>

        {/* Rule Level Presets (matching Flash Anzan) */}
        <div>
          <div className="text-xs font-semibold text-neutral-700 mb-2">
            مستوى القواعد الحسابية (البسيط / مركب أصدقاء 5 / مركب أصدقاء 10 / الشامل):
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {FLASH_LEVEL_CATALOG.map((lvl) => {
              const selected = ruleMode === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => handleSelectRulePreset(lvl.id)}
                  className={`p-3 rounded-lg border text-right transition-colors ${
                    selected
                      ? 'bg-red-700 text-white border-red-700'
                      : 'bg-neutral-50 text-neutral-900 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  <div className="text-xs font-bold">{lvl.title}</div>
                  <div
                    className={`text-[11px] font-mono-math mt-1 truncate ${
                      selected ? 'text-red-100' : 'text-neutral-500'
                    }`}
                  >
                    {lvl.formulaHint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-2 border-t border-neutral-100">
          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">المستوى</span>
            <select
              value={config.level}
              onChange={(e) => {
                const lvl = Number(e.target.value) as CurriculumLevelId;
                const nextRule: FlashRuleMode =
                  lvl <= 1
                    ? 'simple_direct'
                    : lvl === 2
                      ? 'five_complement'
                      : lvl === 3
                        ? 'ten_complement'
                        : 'compound_all';
                setRuleMode(nextRule);
                setConfig((c) => ({
                  ...c,
                  level: lvl,
                  difficulty: lvl <= 1 ? 'beginner' : lvl === 2 ? 'intermediate' : 'advanced',
                  allowFiveComplement: lvl === 2 || lvl >= 4,
                  allowCarry: lvl >= 3,
                  allowBorrow: lvl >= 3,
                  operation: lvl === 7 ? 'mul' : c.operation === 'mul' || c.operation === 'div' ? 'mixed' : c.operation,
                }));
              }}
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7].map((l) => (
                <option key={l} value={l}>
                  المستوى {l}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">نوع العملية</span>
            <select
              value={config.operation}
              onChange={(e) =>
                setConfig((c) => ({ ...c, operation: e.target.value as OperationMode }))
              }
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value="add">جمع فقط (+)</option>
              <option value="sub">طرح فقط (-)</option>
              <option value="mixed">جمع وطرح (±)</option>
              <option value="mul">ضرب (×)</option>
              <option value="div">قسمة (÷)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">الصعوبة</span>
            <select
              value={config.difficulty}
              onChange={(e) => handleDifficultyChange(e.target.value as DifficultyMode)}
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value="beginner">مبتدئ (مباشر صارم)</option>
              <option value="intermediate">متوسط (أصدقاء 5)</option>
              <option value="advanced">متقدم (حمل واستلاف)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">عدد التمارين</span>
            <input
              type="number"
              min={1}
              max={60}
              value={config.count}
              onChange={(e) => setConfig((c) => ({ ...c, count: Number(e.target.value) }))}
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">عدد الحدود</span>
            <input
              type="number"
              min={2}
              max={10}
              disabled={config.operation === 'mul' || config.operation === 'div'}
              value={config.termsCount}
              onChange={(e) => setConfig((c) => ({ ...c, termsCount: Number(e.target.value) }))}
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg disabled:opacity-50"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">نطاق الأرقام (أقصى حد)</span>
            <select
              value={config.maxValue}
              onChange={(e) => {
                const maxV = Number(e.target.value);
                setConfig((c) => ({
                  ...c,
                  minValue:
                    maxV >= 100000
                      ? 100000
                      : maxV >= 10000
                        ? 10000
                        : maxV >= 1000
                          ? 1000
                          : maxV >= 100
                            ? 10
                            : 1,
                  maxValue: maxV,
                }));
              }}
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value={9}>1 – 9 (آحاد)</option>
              <option value={99}>1 – 99 (عشرات)</option>
              <option value={999}>10 – 999 (مئات)</option>
              <option value={9999}>1000 – 9999 (آلاف)</option>
              <option value={99999}>10000 – 99999 (عشرات الآلاف)</option>
              <option value={999999}>100000 – 999999 (مئات الآلاف)</option>
            </select>
          </label>
        </div>

        <div className="mt-4 pt-3 border-t border-neutral-100 flex flex-wrap items-center gap-5 text-xs text-neutral-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={config.difficulty === 'beginner'}
              checked={config.allowFiveComplement}
              onChange={(e) => {
                const next = { ...config, allowFiveComplement: e.target.checked };
                setConfig(next);
                setRuleMode(
                  !next.allowFiveComplement && !next.allowCarry && !next.allowBorrow
                    ? 'simple_direct'
                    : next.allowFiveComplement && !next.allowCarry && !next.allowBorrow
                      ? 'five_complement'
                      : !next.allowFiveComplement && (next.allowCarry || next.allowBorrow)
                        ? 'ten_complement'
                        : 'compound_all'
                );
              }}
              className="accent-red-700"
            />
            <span>السماح بمكملات الخمسة</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={config.difficulty === 'beginner'}
              checked={config.allowCarry}
              onChange={(e) => {
                const next = { ...config, allowCarry: e.target.checked };
                setConfig(next);
                setRuleMode(
                  !next.allowFiveComplement && !next.allowCarry && !next.allowBorrow
                    ? 'simple_direct'
                    : next.allowFiveComplement && !next.allowCarry && !next.allowBorrow
                      ? 'five_complement'
                      : !next.allowFiveComplement && (next.allowCarry || next.allowBorrow)
                        ? 'ten_complement'
                        : 'compound_all'
                );
              }}
              className="accent-red-700"
            />
            <span>السماح بالحمل (مكمل 10 للجمع)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={config.difficulty === 'beginner'}
              checked={config.allowBorrow}
              onChange={(e) => {
                const next = { ...config, allowBorrow: e.target.checked };
                setConfig(next);
                setRuleMode(
                  !next.allowFiveComplement && !next.allowCarry && !next.allowBorrow
                    ? 'simple_direct'
                    : next.allowFiveComplement && !next.allowCarry && !next.allowBorrow
                      ? 'five_complement'
                      : !next.allowFiveComplement && (next.allowCarry || next.allowBorrow)
                        ? 'ten_complement'
                        : 'compound_all'
                );
              }}
              className="accent-red-700"
            />
            <span>السماح بالاستلاف (مكمل 10 للطرح)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer mr-auto">
            <input
              type="checkbox"
              checked={showSorobanHelper}
              onChange={(e) => setShowSorobanHelper(e.target.checked)}
              className="accent-red-700"
            />
            <span>إظهار المعداد المساعد (إيقافه = وضع الحساب الذهني)</span>
          </label>
        </div>

        {genError && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
            {genError}
          </div>
        )}
      </div>

      {/* Main Split Workspace: Exercises + Optional Soroban */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className={`${showSorobanHelper ? 'lg:col-span-6' : 'lg:col-span-12'} bg-white border border-neutral-200 rounded-xl p-5 space-y-4`}
        >
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <div className="text-sm font-bold text-neutral-900">
              التمارين ({exercises.length})
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono-math font-semibold text-neutral-700">
              <Clock className="w-3.5 h-3.5 text-red-700" />
              <span>
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {exercises.map((ex, idx) => {
              const raw = (answers[ex.id] || '').trim();
              const isCorrect = submitted && raw !== '' && Number(raw) === ex.answer;
              const isFocused = activeExerciseId === ex.id;
              const expr =
                ex.kind === 'mul' || ex.kind === 'div'
                  ? `${ex.startValue} ${ex.terms[0].op} ${ex.terms[0].value}`
                  : [`${ex.startValue}`, ...ex.terms.map((t) => `${t.op} ${t.value}`)].join(' ');

              return (
                <div
                  key={ex.id}
                  onClick={() => setActiveExerciseId(ex.id)}
                  className={`p-3 rounded-lg border transition-colors ${
                    submitted
                      ? isCorrect
                        ? 'bg-emerald-50 border-emerald-300'
                        : 'bg-red-50 border-red-300'
                      : isFocused
                        ? 'bg-neutral-50 border-red-400'
                        : 'bg-white border-neutral-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-mono-math text-neutral-400">#{idx + 1}</span>
                    {submitted && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold">
                        {isCorrect ? (
                          <span className="text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> صحيح
                          </span>
                        ) : (
                          <span className="text-red-700 inline-flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> الصحيح:{' '}
                            <span className="font-mono-math">{ex.answer}</span>
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-math text-sm font-bold text-neutral-900">
                      {expr} =
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      disabled={submitted}
                      value={answers[ex.id] || ''}
                      onFocus={() => setActiveExerciseId(ex.id)}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [ex.id]: e.target.value.replace(/[^0-9-]/g, ''),
                        }))
                      }
                      className="w-24 sm:w-28 px-2.5 py-1.5 text-center font-mono-math text-sm font-bold bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-red-700"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {scoreStats && (
            <div className="p-4 rounded-lg bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm">
                النتيجة النهائية:{' '}
                <strong className="font-mono-math">
                  {scoreStats.correct} / {scoreStats.total}
                </strong>
              </div>
              <div className="text-sm">
                نسبة الدقة:{' '}
                <strong className="font-mono-math text-red-400">{scoreStats.accuracy}%</strong>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!submitted ? (
              <button
                type="submit"
                className="px-5 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 transition-colors"
              >
                تصحيح جميع التمارين
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleGenerate()}
                className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors"
              >
                مجموعة تمارين جديدة
              </button>
            )}

            {showSorobanHelper && activeExerciseId && !submitted && (
              <button
                type="button"
                onClick={() =>
                  setAnswers((prev) => ({ ...prev, [activeExerciseId]: String(boardVal) }))
                }
                className="px-4 py-2.5 border border-neutral-300 text-xs font-semibold text-neutral-800 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                نقل قيمة المعداد (<span className="font-mono-math">{boardVal}</span>) إلى الإجابة
              </button>
            )}
          </div>
        </form>

        {showSorobanHelper && (
          <div className="lg:col-span-6">
            <SorobanBoard
              key={`ex-soroban-${config.maxValue >= 10000 ? 9 : 7}`}
              columnsCount={config.maxValue >= 10000 ? 9 : 7}
              compact
              onChange={(val) => setBoardVal(val)}
              title="المعداد المساعد للحل"
            />
          </div>
        )}
      </div>
    </div>
  );
};
