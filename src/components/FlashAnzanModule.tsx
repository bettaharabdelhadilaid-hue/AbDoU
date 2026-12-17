import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Play, RotateCcw, XCircle, Zap } from 'lucide-react';
import {
  createFlashSchedule,
  FLASH_LEVEL_CATALOG,
  FlashAnzanConfig,
  FlashRuleMode,
  FlashSchedule,
  getActiveFlashFrameAt,
} from '../engines/flashAnzanEngine';
import { generateSorobanSteps, SorobanStep } from '../engines/sorobanEngine';
import { SorobanBoard } from './SorobanBoard';

interface FlashHistoryItem {
  id: string;
  ruleLabel: string;
  termsCount: number;
  digits: number;
  speedMs: number;
  expected: number;
  userAnswer: number;
  correct: boolean;
  timestamp: string;
}

interface FlashAnzanModuleProps {
  onSessionComplete: (payload: {
    correctCount: number;
    totalCount: number;
    accuracy: number;
    durationSeconds: number;
  }) => Promise<void>;
}

const SPEED_PRESETS = [
  { label: 'تمهيدي (1000ms)', displayMs: 1000, intervalMs: 350 },
  { label: 'قياسي (650ms)', displayMs: 650, intervalMs: 250 },
  { label: 'سريع (400ms)', displayMs: 400, intervalMs: 180 },
  { label: 'بطولة (220ms)', displayMs: 220, intervalMs: 120 },
];

export const FlashAnzanModule: React.FC<FlashAnzanModuleProps> = ({ onSessionComplete }) => {
  const [config, setConfig] = useState<FlashAnzanConfig>({
    ruleMode: 'simple_direct',
    termsCount: 5,
    digits: 1,
    displayMs: 650,
    intervalMs: 250,
    operation: 'mixed',
  });

  const [phase, setPhase] = useState<'idle' | 'running' | 'answering' | 'reviewed'>('idle');
  const [schedule, setSchedule] = useState<FlashSchedule | null>(null);
  const [visibleText, setVisibleText] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [userAnswer, setUserAnswer] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<FlashHistoryItem[]>([]);
  const [showSorobanReplay, setShowSorobanReplay] = useState(false);

  const startPerfRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const activeLevelDef =
    FLASH_LEVEL_CATALOG.find((l) => l.id === config.ruleMode) || FLASH_LEVEL_CATALOG[0];

  const replaySteps: SorobanStep[] | null = useMemo(() => {
    if (!showSorobanReplay || !schedule) return null;
    const ops = schedule.exercise.terms
      .filter((t): t is { op: '+' | '-'; value: number } => t.op === '+' || t.op === '-')
      .map((t) => ({ op: t.op, value: t.value }));
    return generateSorobanSteps(
      schedule.exercise.startValue,
      ops,
      config.digits >= 5 ? 9 : 7
    );
  }, [showSorobanReplay, schedule, config.digits]);

  const startFlashSession = () => {
    const { schedule: nextSchedule, error } = createFlashSchedule(config);
    if (error || !nextSchedule) {
      setErrorMsg(error || 'تعذر بدء الجلسة.');
      return;
    }

    setErrorMsg(null);
    setShowSorobanReplay(false);
    setSchedule(nextSchedule);
    setUserAnswer('');
    setVisibleText('');
    setActiveIndex(-1);
    setPhase('running');
    startPerfRef.current = performance.now();

    const tick = () => {
      const elapsed = performance.now() - startPerfRef.current;
      const state = getActiveFlashFrameAt(nextSchedule, elapsed);

      if (state.status === 'showing') {
        setVisibleText(state.frame.displayText);
        setActiveIndex(state.frame.index);
        rafRef.current = requestAnimationFrame(tick);
      } else if (state.status === 'blank') {
        setVisibleText('');
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setVisibleText('');
        setPhase('answering');
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedule || userAnswer.trim() === '') return;

    const parsed = Number(userAnswer.trim());
    const expected = schedule.exercise.answer;
    const isCorrect = !Number.isNaN(parsed) && parsed === expected;
    const durationSec = Math.max(1, Math.round(schedule.totalDurationMs / 1000));

    const item: FlashHistoryItem = {
      id: `fl-${Date.now()}`,
      ruleLabel: activeLevelDef.shortLabel,
      termsCount: config.termsCount,
      digits: config.digits,
      speedMs: config.displayMs,
      expected,
      userAnswer: parsed,
      correct: isCorrect,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    };

    setHistory((prev) => [item, ...prev.slice(0, 14)]);
    setPhase('reviewed');

    await onSessionComplete({
      correctCount: isCorrect ? 1 : 0,
      totalCount: 1,
      accuracy: isCorrect ? 100 : 0,
      durationSeconds: durationSec,
    });
  };

  const totalDone = history.length;
  const totalCorrect = history.filter((h) => h.correct).length;
  const sessionAcc = totalDone > 0 ? Math.round((totalCorrect / totalDone) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Level & Rule Selection + Timing Settings */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200">
          <div>
            <h2 className="font-display text-xl font-bold text-neutral-900">
              تدريب الفلاش أنزان بجميع المستويات (Flash Anzan)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              مؤقت عالي الدقة مستقل عن تأخر العرض · تغطية كاملة للبسيط وأصدقاء 5 وأصدقاء 10 والمركب
              الشامل
            </p>
          </div>
          <div className="text-xs text-neutral-600">
            دقة الجلسة الحالية:{' '}
            <span className="font-mono-math font-bold text-red-700">{sessionAcc}%</span> ·
            المحاولات:{' '}
            <span className="font-mono-math font-bold">{totalDone}</span>
          </div>
        </div>

        {/* 4 Soroban Flash Levels Selector */}
        <div>
          <div className="text-xs font-semibold text-neutral-700 mb-2">
            اختر مستوى القواعد الحسابية في الفلاش أنزان:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {FLASH_LEVEL_CATALOG.map((lvl) => {
              const selected = config.ruleMode === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={phase === 'running'}
                  onClick={() => {
                    setConfig((c) => ({ ...c, ruleMode: lvl.id }));
                    setPhase('idle');
                    setShowSorobanReplay(false);
                  }}
                  className={`p-3.5 rounded-lg border text-right transition-colors ${
                    selected
                      ? 'bg-red-700 text-white border-red-700'
                      : 'bg-neutral-50 text-neutral-900 border-neutral-200 hover:bg-neutral-100'
                  } disabled:opacity-60`}
                >
                  <div className="text-xs font-bold">{lvl.title}</div>
                  <div
                    className={`text-[11px] mt-1 leading-relaxed ${
                      selected ? 'text-red-100' : 'text-neutral-500'
                    }`}
                  >
                    {lvl.description}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 p-3 rounded-lg bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-neutral-800">{activeLevelDef.title}</span>
            <span className="font-mono-math text-red-700 font-semibold">
              {activeLevelDef.formulaHint}
            </span>
          </div>
        </div>

        {/* Speed Presets + Fine Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-2 border-t border-neutral-100">
          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">عدد الخانات</span>
            <select
              disabled={phase === 'running'}
              value={config.digits}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  digits: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6,
                }))
              }
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value={1}>1 (آحاد 1-9)</option>
              <option value={2}>2 (عشرات 10-99)</option>
              <option value={3}>3 (مئات 100-999)</option>
              <option value={4}>4 (آلاف 1000-9999)</option>
              <option value={5}>5 (عشرات الآلاف 10000-99999)</option>
              <option value={6}>6 (مئات الآلاف 100000-999999)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">عدد الحدود</span>
            <input
              type="number"
              min={2}
              max={25}
              disabled={phase === 'running'}
              value={config.termsCount}
              onChange={(e) => setConfig((c) => ({ ...c, termsCount: Number(e.target.value) }))}
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">مدة العرض (ms)</span>
            <input
              type="number"
              min={120}
              max={5000}
              step={50}
              disabled={phase === 'running'}
              value={config.displayMs}
              onChange={(e) => setConfig((c) => ({ ...c, displayMs: Number(e.target.value) }))}
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">الفاصل الزمني (ms)</span>
            <input
              type="number"
              min={50}
              max={3000}
              step={50}
              disabled={phase === 'running'}
              value={config.intervalMs}
              onChange={(e) => setConfig((c) => ({ ...c, intervalMs: Number(e.target.value) }))}
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">العمليات</span>
            <select
              disabled={phase === 'running'}
              value={config.operation}
              onChange={(e) =>
                setConfig((c) => ({ ...c, operation: e.target.value as 'add' | 'mixed' }))
              }
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value="mixed">جمع وطرح (±)</option>
              <option value="add">جمع فقط (+)</option>
            </select>
          </label>

          <div className="block">
            <span className="text-xs font-semibold text-neutral-700">سرعة جاهزة</span>
            <select
              disabled={phase === 'running'}
              value={`${config.displayMs}-${config.intervalMs}`}
              onChange={(e) => {
                const [d, i] = e.target.value.split('-').map(Number);
                if (d && i) setConfig((c) => ({ ...c, displayMs: d, intervalMs: i }));
              }}
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value="">مخصص</option>
              {SPEED_PRESETS.map((p) => (
                <option key={p.label} value={`${p.displayMs}-${p.intervalMs}`}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Flash Display Stage & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-8 flex flex-col items-center justify-center min-h-[340px]">
            {phase === 'idle' && (
              <div className="text-center space-y-5">
                <div className="w-14 h-14 mx-auto rounded-full bg-red-700/20 border border-red-600/40 flex items-center justify-center">
                  <Zap className="w-7 h-7 text-red-500" />
                </div>
                <div>
                  <div className="text-xs text-red-400 font-semibold mb-1">
                    {activeLevelDef.title}
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">جاهز للتركيز البصري</h3>
                  <p className="text-xs text-neutral-400 mt-1">
                    ستظهر <span className="font-mono-math text-white">{config.termsCount}</span>{' '}
                    أرقام تباعاً بسرعة{' '}
                    <span className="font-mono-math text-white">{config.displayMs}ms</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startFlashSession}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-red-700 text-white text-sm font-bold rounded-lg hover:bg-red-800 transition-colors"
                >
                  <Play className="w-4 h-4" />
                  بدء العرض الآن
                </button>
              </div>
            )}

            {phase === 'running' && (
              <div className="text-center w-full">
                <div className="text-xs text-neutral-400 font-mono-math mb-4">
                  {activeIndex >= 0 ? `${activeIndex + 1} / ${config.termsCount}` : '...'}
                </div>
                <div
                  data-testid="flash-stage-number"
                  className="h-28 flex items-center justify-center font-mono-math tabular-nums text-5xl sm:text-7xl font-bold text-white tracking-wider"
                >
                  {visibleText}
                </div>
              </div>
            )}

            {phase === 'answering' && (
              <form onSubmit={handleSubmitAnswer} className="w-full max-w-xs text-center space-y-4">
                <h3 className="font-display text-lg font-bold text-white">أدخل الناتج النهائي</h3>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value.replace(/[^0-9-]/g, ''))}
                  placeholder="0"
                  className="w-full px-4 py-3 text-center font-mono-math text-3xl font-bold bg-neutral-800 text-white border border-neutral-700 rounded-lg focus:outline-none focus:border-red-500"
                />
                <button
                  type="submit"
                  className="w-full py-3 bg-red-700 text-white text-sm font-bold rounded-lg hover:bg-red-800 transition-colors"
                >
                  تحقق من الإجابة
                </button>
              </form>
            )}

            {phase === 'reviewed' && schedule && (
              <div className="text-center space-y-5 w-full max-w-md">
                {Number(userAnswer.trim()) === schedule.exercise.answer ? (
                  <div className="inline-flex items-center gap-2 text-emerald-400 text-lg font-bold">
                    <CheckCircle2 className="w-6 h-6" />
                    إجابة صحيحة!
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 text-red-400 text-lg font-bold">
                    <XCircle className="w-6 h-6" />
                    إجابة غير دقيقة
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 bg-neutral-800/80 border border-neutral-700 rounded-lg p-4">
                  <div>
                    <div className="text-xs text-neutral-400">إجابتك</div>
                    <div className="font-mono-math text-2xl font-bold text-white mt-1">
                      {userAnswer}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-400">الإجابة الصحيحة</div>
                    <div className="font-mono-math text-2xl font-bold text-emerald-400 mt-1">
                      {schedule.exercise.answer}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-neutral-300 font-mono-math bg-neutral-800 rounded-lg p-3">
                  {schedule.frames.map((f) => f.displayText).join(' ')} = {schedule.exercise.answer}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={startFlashSession}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    جولة جديدة
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSorobanReplay((v) => !v)}
                    className="px-4 py-2.5 bg-neutral-800 text-neutral-100 border border-neutral-700 text-xs font-semibold rounded-lg hover:bg-neutral-700 transition-colors"
                  >
                    {showSorobanReplay ? 'إخفاء شرح المعداد' : 'شرح الخطوات على المعداد'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {showSorobanReplay && replaySteps && (
            <SorobanBoard
              key={`replay-${config.digits >= 5 ? 9 : 7}`}
              columnsCount={config.digits >= 5 ? 9 : 7}
              guidedSteps={replaySteps}
              compact
              title="شرح خطوات عملية الفلاش أنزان على المعداد"
            />
          )}
        </div>

        {/* Session History */}
        <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl p-5">
          <h3 className="font-display text-base font-bold text-neutral-900 pb-3 border-b border-neutral-200">
            سجل جلسات الفلاش أنزان
          </h3>
          {history.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center">
              لم تكتمل أي جولة بعد. ابدأ أول عرض لتسجيل النتائج هنا.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100 mt-2">
              {history.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-neutral-900">{item.ruleLabel}</div>
                    <div className="text-neutral-500 font-mono-math">
                      {item.termsCount} حدود · {item.digits} خانة · {item.speedMs}ms ·{' '}
                      {item.timestamp}
                    </div>
                  </div>
                  <div className="text-left">
                    <span
                      className={`font-semibold ${
                        item.correct ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.correct ? 'صحيح' : 'خطأ'}
                    </span>
                    <div className="font-mono-math text-neutral-600">
                      {item.userAnswer} / {item.expected}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
