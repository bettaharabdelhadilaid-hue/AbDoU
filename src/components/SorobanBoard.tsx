import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  Undo2,
  Trash2,
  Eye,
  EyeOff,
  Play,
  Pause,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  clickEarthBead,
  createEmptySoroban,
  getColumnDigit,
  numberToSoroban,
  PLACE_LABELS_AR,
  setColumnDigit,
  SorobanState,
  SorobanStep,
  sorobanToNumber,
  toggleHeavenBead,
} from '../engines/sorobanEngine';

interface SorobanBoardProps {
  columnsCount?: number;
  value?: number;
  onChange?: (newValue: number, state: SorobanState) => void;
  guidedSteps?: SorobanStep[] | null;
  compact?: boolean;
  allowMentalMask?: boolean;
  title?: string;
}

export const SorobanBoard: React.FC<SorobanBoardProps> = ({
  columnsCount = 9,
  value,
  onChange,
  guidedSteps = null,
  compact = false,
  allowMentalMask = true,
  title = 'المعداد الياباني التفاعلي (Soroban)',
}) => {
  const [cols, setCols] = useState<number>(columnsCount);
  const [state, setState] = useState<SorobanState>(() =>
    typeof value === 'number' ? numberToSoroban(value, columnsCount) : createEmptySoroban(columnsCount)
  );
  const [history, setHistory] = useState<SorobanState[]>([]);
  const [numberInput, setNumberInput] = useState<string>('');
  const [showPlaceLabels, setShowPlaceLabels] = useState<boolean>(true);
  const [hideBeadsMental, setHideBeadsMental] = useState<boolean>(false);

  // Guided step playback
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isPlayingSteps, setIsPlayingSteps] = useState<boolean>(false);

  useEffect(() => {
    if (typeof value === 'number') {
      try {
        setState(numberToSoroban(value, cols));
      } catch {
        // Ignore out-of-range external value
      }
    }
  }, [value, cols]);

  useEffect(() => {
    if (guidedSteps && guidedSteps.length > 0) {
      setStepIdx(0);
      setIsPlayingSteps(false);
      setState(guidedSteps[0].state);
    }
  }, [guidedSteps]);

  useEffect(() => {
    if (!isPlayingSteps || !guidedSteps || guidedSteps.length === 0) return;
    if (stepIdx >= guidedSteps.length - 1) {
      setIsPlayingSteps(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      setState(guidedSteps[nextIdx].state);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [isPlayingSteps, stepIdx, guidedSteps]);

  const currentNumber = sorobanToNumber(state);

  const commitState = (nextState: SorobanState) => {
    setHistory((prev) => [...prev.slice(-29), state]);
    setState(nextState);
    if (onChange) {
      onChange(sorobanToNumber(nextState), nextState);
    }
  };

  const handleReset = () => {
    const empty = createEmptySoroban(cols);
    setHistory((prev) => [...prev.slice(-29), state]);
    setState(empty);
    if (onChange) onChange(0, empty);
  };

  const handleClear = () => {
    const empty = createEmptySoroban(cols);
    setHistory([]);
    setState(empty);
    setNumberInput('');
    if (onChange) onChange(0, empty);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setState(prev);
    if (onChange) onChange(sorobanToNumber(prev), prev);
  };

  const handleApplyNumber = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = numberInput.trim();
    if (!/^\d+$/.test(cleaned)) return;
    const parsed = Number(cleaned);
    const maxVal = 10 ** cols - 1;
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > maxVal) return;
    commitState(numberToSoroban(parsed, cols));
  };

  const handleChangeColumns = (newCols: number) => {
    const clampedVal = Math.min(currentNumber, 10 ** newCols - 1);
    setCols(newCols);
    setHistory([]);
    const next = numberToSoroban(clampedVal, newCols);
    setState(next);
    if (onChange) onChange(clampedVal, next);
  };

  const handleColumnKeyDown = (e: React.KeyboardEvent, colIndex: number) => {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      commitState(setColumnDigit(state, colIndex, Number(e.key)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const cur = getColumnDigit(state.columns[colIndex]);
      commitState(setColumnDigit(state, colIndex, Math.min(9, cur + 1)));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const cur = getColumnDigit(state.columns[colIndex]);
      commitState(setColumnDigit(state, colIndex, Math.max(0, cur - 1)));
    } else if (e.key === ' ') {
      e.preventDefault();
      commitState(toggleHeavenBead(state, colIndex));
    }
  };

  const activeStep = guidedSteps && guidedSteps.length > 0 ? guidedSteps[stepIdx] : null;

  return (
    <section className="bg-white border border-neutral-200 rounded-xl p-4 md:p-6">
      {/* Header & Live Numeric Readout */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200">
        <div>
          <h2 className="font-display text-lg font-bold text-neutral-900">{title}</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            الخرزة العلوية = 5 · الخرزة السفلية = 1 · استخدم اللمس أو الماوس أو لوحة المفاتيح (0-9)
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-neutral-900 text-white px-5 py-2 rounded-lg border border-neutral-800">
            <span className="text-xs text-neutral-400 ml-3">القيمة الحالية</span>
            <span
              data-testid="soroban-readout"
              className="font-mono-math tabular-nums text-2xl font-bold tracking-wider text-white"
            >
              {currentNumber.toLocaleString('en-US')}
            </span>
          </div>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-neutral-100">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-800 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-red-700" />
            تصفير
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-800 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" />
            تراجع
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            مسح السجل
          </button>

          {!compact && (
            <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg">
              {[5, 7, 9, 13].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => handleChangeColumns(count)}
                  className={`px-2.5 py-1 text-xs font-mono-math font-semibold rounded-md transition-colors ${
                    cols === count
                      ? 'bg-red-700 text-white'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPlaceLabels((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0"
          >
            {showPlaceLabels ? 'إخفاء المنازل' : 'إظهار المنازل'}
          </button>

          {allowMentalMask && (
            <button
              type="button"
              onClick={() => setHideBeadsMental((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                hideBeadsMental
                  ? 'bg-red-700 text-white border-red-700'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              {hideBeadsMental ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {hideBeadsMental ? 'إظهار الخرزات' : 'وضع التخيل الذهني'}
            </button>
          )}

          <form onSubmit={handleApplyNumber} className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              value={numberInput}
              onChange={(e) => setNumberInput(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="أدخل رقماً..."
              aria-label="تمثيل رقم على المعداد"
              className="w-28 px-3 py-1.5 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-none focus:border-red-700"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
            >
              تمثيل
            </button>
          </form>
        </div>
      </div>

      {/* Physical Soroban Frame — STRICTLY LTR so place values align left-to-right */}
      <div className="mt-4 overflow-x-auto pb-2" dir="ltr">
        <div
          className="mx-auto min-w-max rounded-xl bg-neutral-900 p-3 sm:p-4 border-4 border-neutral-800 select-none"
          role="application"
          aria-label="Interactive Japanese Soroban Abacus"
        >
          {/* Top Column Digit Readout Row */}
          <div className="flex justify-center gap-1.5 sm:gap-2.5 mb-2">
            {state.columns.map((col, colIndex) => {
              const power = state.columns.length - 1 - colIndex;
              const isHighlighted = activeStep?.highlightedColumn === colIndex;
              const digit = getColumnDigit(col);
              return (
                <div
                  key={`head-${colIndex}`}
                  className="w-11 sm:w-13 flex flex-col items-center gap-0.5"
                >
                  <span
                    className={`font-mono-math tabular-nums text-sm font-bold px-2 py-0.5 rounded ${
                      isHighlighted
                        ? 'bg-red-700 text-white'
                        : 'text-neutral-200 bg-neutral-800'
                    }`}
                  >
                    {hideBeadsMental ? '?' : digit}
                  </span>
                  {showPlaceLabels && (
                    <span className="text-[10px] text-neutral-400 truncate max-w-full" dir="rtl">
                      {PLACE_LABELS_AR[power] || `10^${power}`}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Soroban Inner Workspace */}
          <div className="relative bg-neutral-100 rounded-lg border-2 border-neutral-700 px-2 py-2">
            {/* Columns Grid */}
            <div className="flex justify-center gap-1.5 sm:gap-2.5 relative">
              {state.columns.map((col, colIndex) => {
                const power = state.columns.length - 1 - colIndex;
                const isUnitDot = power % 3 === 0;
                const isHighlighted = activeStep?.highlightedColumn === colIndex;

                return (
                  <div
                    key={`col-${colIndex}`}
                    tabIndex={0}
                    onKeyDown={(e) => handleColumnKeyDown(e, colIndex)}
                    aria-label={`Column 10^${power}, value ${getColumnDigit(col)}`}
                    className={`relative w-11 sm:w-13 flex flex-col items-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${
                      isHighlighted ? 'bg-red-50/80' : ''
                    }`}
                  >
                    {/* Vertical Rod */}
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-1.5 bg-neutral-400 rounded-full z-0"
                    />

                    {/* Heaven Deck (1 bead worth 5) */}
                    <div className="relative z-10 w-full h-18 flex flex-col items-center justify-start pt-1">
                      <button
                        type="button"
                        onClick={() => commitState(toggleHeavenBead(state, colIndex))}
                        aria-label={`Toggle heaven bead (5) in column 10^${power}`}
                        className={`soroban-bead-transition w-10 sm:w-11 h-7 rounded-full border-2 shadow-sm flex items-center justify-center cursor-pointer ${
                          hideBeadsMental ? 'opacity-10' : 'opacity-100'
                        } ${
                          col.heavenActive
                            ? 'translate-y-8 bg-red-700 border-red-900'
                            : 'translate-y-0 bg-neutral-700 border-neutral-900 hover:bg-neutral-600'
                        }`}
                      >
                        <span className="w-5 h-0.5 bg-white/30 rounded-full" />
                      </button>
                    </div>

                    {/* Horizontal Reckoning Bar */}
                    <div className="relative z-20 w-[calc(100%+10px)] h-3 bg-neutral-800 flex items-center justify-center">
                      {isUnitDot && (
                        <span
                          title={PLACE_LABELS_AR[power]}
                          className="w-2 h-2 rounded-full bg-white"
                        />
                      )}
                    </div>

                    {/* Earth Deck (4 beads worth 1 each) */}
                    <div className="relative z-10 w-full h-40 flex flex-col items-center justify-start pt-2 gap-1.5">
                      {([0, 1, 2, 3] as const).map((beadIndex) => {
                        const isActive = beadIndex < col.earthActiveCount;
                        return (
                          <button
                            key={beadIndex}
                            type="button"
                            onClick={() => commitState(clickEarthBead(state, colIndex, beadIndex))}
                            aria-label={`Earth bead ${beadIndex + 1} in column 10^${power}`}
                            className={`soroban-bead-transition w-10 sm:w-11 h-7 rounded-full border-2 shadow-sm flex items-center justify-center cursor-pointer ${
                              hideBeadsMental ? 'opacity-10' : 'opacity-100'
                            } ${
                              isActive
                                ? '-translate-y-1 bg-red-600 border-red-800'
                                : 'translate-y-7 bg-neutral-300 border-neutral-500 hover:bg-neutral-200'
                            }`}
                          >
                            <span className="w-5 h-0.5 bg-black/15 rounded-full" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Step-by-Step Guided Demonstration Bar */}
      {guidedSteps && guidedSteps.length > 0 && activeStep && (
        <div className="mt-4 pt-4 border-t border-neutral-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-neutral-500 mb-1">
              الخطوة <span className="font-mono-math">{stepIdx + 1}</span> /{' '}
              <span className="font-mono-math">{guidedSteps.length}</span> ·{' '}
              <span className="font-semibold text-red-700">{activeStep.arabicTitle}</span>
            </div>
            <p className="text-sm text-neutral-800 font-medium">{activeStep.arabicExplanation}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={stepIdx <= 0}
              onClick={() => {
                setIsPlayingSteps(false);
                const prev = stepIdx - 1;
                setStepIdx(prev);
                setState(guidedSteps[prev].state);
              }}
              className="px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4 inline" /> السابق
            </button>

            <button
              type="button"
              onClick={() => {
                if (stepIdx >= guidedSteps.length - 1) {
                  setStepIdx(0);
                  setState(guidedSteps[0].state);
                }
                setIsPlayingSteps((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 transition-colors"
            >
              {isPlayingSteps ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlayingSteps ? 'إيقاف' : 'تشغيل تلقائي'}
            </button>

            <button
              type="button"
              disabled={stepIdx >= guidedSteps.length - 1}
              onClick={() => {
                setIsPlayingSteps(false);
                const next = stepIdx + 1;
                setStepIdx(next);
                setState(guidedSteps[next].state);
              }}
              className="px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100 disabled:opacity-40"
            >
              التالي <ChevronLeft className="w-4 h-4 inline" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
