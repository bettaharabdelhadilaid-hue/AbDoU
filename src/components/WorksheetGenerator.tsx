import React, { useMemo, useState } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { CurriculumLevelId, DifficultyMode, OperationMode } from '../engines/exerciseGenerator';
import { FLASH_LEVEL_CATALOG, FlashRuleMode } from '../engines/flashAnzanEngine';
import {
  buildWorksheet,
  WorksheetConfig,
  WorksheetLayoutPreset,
  WorksheetOrientation,
} from '../services/worksheetBuilder';
import { exportWorksheetToPdf } from '../services/worksheetPdfService';

interface WorksheetGeneratorProps {
  defaultStudentName?: string;
  defaultTeacherName?: string;
  defaultLevel?: CurriculumLevelId;
}

export const WorksheetGenerator: React.FC<WorksheetGeneratorProps> = ({
  defaultStudentName = '',
  defaultTeacherName = '',
  defaultLevel = 1,
}) => {
  const [config, setConfig] = useState<WorksheetConfig>({
    title: 'ورقة عمل تدريبية — السوروبان',
    studentName: defaultStudentName,
    teacherName: defaultTeacherName,
    dateStr: new Date().toISOString().slice(0, 10),
    level: defaultLevel,
    ruleMode: defaultLevel <= 1 ? 'simple_direct' : defaultLevel === 2 ? 'five_complement' : 'compound_all',
    operation: 'mixed',
    difficulty: defaultLevel <= 1 ? 'beginner' : 'intermediate',
    orientation: 'portrait',
    preset: 'sixty_ops',
    includeAnswerKey: true,
    minValue: 1,
    maxValue: 9,
  });

  const [seed, setSeed] = useState(0);

  const worksheet = useMemo(() => {
    void seed;
    return buildWorksheet(config);
  }, [config, seed]);

  return (
    <div className="space-y-6">
      {/* Configuration Panel */}
      <div className="no-print bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200">
          <div>
            <h2 className="font-display text-xl font-bold text-neutral-900">
              مولّد أوراق العمل القابلة للطباعة (A4)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              يدعم الطول والعرض · 60 عملية · 10 أعمدة × 5 أسطر · 6 حدود · أعمدة A, B, C, D · مفتاح
              إجابات
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSeed((s) => s + 1)}
              className="px-3.5 py-2 text-xs font-semibold border border-neutral-300 text-neutral-800 rounded-lg hover:bg-neutral-100"
            >
              توليد أرقام جديدة
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!!worksheet.error}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة مباشرة
            </button>
            <button
              type="button"
              onClick={() => exportWorksheetToPdf(worksheet)}
              disabled={!!worksheet.error}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 disabled:opacity-40"
            >
              <FileDown className="w-3.5 h-3.5" />
              تصدير PDF (A4)
            </button>
          </div>
        </div>

        {/* Rule Level Presets */}
        <div>
          <div className="text-xs font-semibold text-neutral-700 mb-2">
            مستوى القواعد الحسابية لورقة العمل:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {FLASH_LEVEL_CATALOG.map((lvl) => {
              const selected = config.ruleMode === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() =>
                    setConfig((c) => ({
                      ...c,
                      ruleMode: lvl.id as FlashRuleMode,
                      level: lvl.level,
                      difficulty: lvl.difficulty,
                    }))
                  }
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-neutral-100">
          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">قالب ورقة العمل</span>
            <select
              value={config.preset}
              onChange={(e) =>
                setConfig((c) => ({ ...c, preset: e.target.value as WorksheetLayoutPreset }))
              }
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value="sixty_ops">60 عملية (10 أعمدة × 6 أسطر)</option>
              <option value="ten_by_five">10 أعمدة × 5 أسطر (50 عملية)</option>
              <option value="four_vertical_abcd">أعمدة A, B, C, D (4 حدود عمودية)</option>
              <option value="six_term_vertical">عمليات من 6 حدود عمودية</option>
              <option value="single_column">تمارين عمود واحد</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">اتجاه الصفحة (A4)</span>
            <select
              value={config.orientation}
              onChange={(e) =>
                setConfig((c) => ({ ...c, orientation: e.target.value as WorksheetOrientation }))
              }
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value="portrait">عمودي (Portrait)</option>
              <option value="landscape">أفقي (Landscape)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">المستوى</span>
            <select
              value={config.level}
              onChange={(e) => {
                const lvl = Number(e.target.value) as CurriculumLevelId;
                setConfig((c) => ({
                  ...c,
                  level: lvl,
                  ruleMode:
                    lvl <= 1
                      ? 'simple_direct'
                      : lvl === 2
                        ? 'five_complement'
                        : lvl === 3
                          ? 'ten_complement'
                          : 'compound_all',
                  difficulty: lvl <= 1 ? 'beginner' : lvl === 2 ? 'intermediate' : 'advanced',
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
            <span className="text-xs font-semibold text-neutral-700">العملية والصعوبة</span>
            <div className="mt-1 flex gap-2">
              <select
                value={config.operation}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, operation: e.target.value as OperationMode }))
                }
                className="flex-1 px-2 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
              >
                <option value="mixed">±</option>
                <option value="add">+</option>
                <option value="sub">-</option>
                <option value="mul">×</option>
                <option value="div">÷</option>
              </select>
              <select
                value={config.difficulty}
                onChange={(e) => {
                  const diff = e.target.value as DifficultyMode;
                  setConfig((c) => ({
                    ...c,
                    difficulty: diff,
                    ruleMode:
                      diff === 'beginner'
                        ? 'simple_direct'
                        : diff === 'intermediate'
                          ? 'five_complement'
                          : 'compound_all',
                    level: diff === 'beginner' ? 1 : diff === 'intermediate' ? 2 : 4,
                  }));
                }}
                className="flex-1 px-2 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
              >
                <option value="beginner">مبتدئ</option>
                <option value="intermediate">متوسط</option>
                <option value="advanced">متقدم</option>
              </select>
            </div>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">اسم الطالب</span>
            <input
              type="text"
              value={config.studentName}
              onChange={(e) => setConfig((c) => ({ ...c, studentName: e.target.value }))}
              placeholder="اختياري..."
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">اسم المعلم</span>
            <input
              type="text"
              value={config.teacherName}
              onChange={(e) => setConfig((c) => ({ ...c, teacherName: e.target.value }))}
              placeholder="اختياري..."
              className="mt-1 w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">نطاق الأرقام</span>
            <select
              value={config.maxValue}
              onChange={(e) => {
                const mv = Number(e.target.value);
                setConfig((c) => ({
                  ...c,
                  minValue:
                    mv >= 100000
                      ? 100000
                      : mv >= 10000
                        ? 10000
                        : mv >= 1000
                          ? 1000
                          : mv >= 100
                            ? 10
                            : 1,
                  maxValue: mv,
                }));
              }}
              className="mt-1 w-full px-3 py-2 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
            >
              <option value={9}>1 – 9</option>
              <option value={99}>1 – 99</option>
              <option value={999}>10 – 999</option>
              <option value={9999}>1000 – 9999 (آلاف)</option>
              <option value={99999}>10000 – 99999 (عشرات الآلاف)</option>
              <option value={999999}>100000 – 999999 (مئات الآلاف)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-neutral-700">التاريخ ومفتاح الإجابة</span>
            <div className="mt-1 flex items-center gap-3">
              <input
                type="date"
                value={config.dateStr}
                onChange={(e) => setConfig((c) => ({ ...c, dateStr: e.target.value }))}
                className="flex-1 px-2 py-1.5 text-xs font-mono-math bg-neutral-50 border border-neutral-300 rounded-lg"
              />
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={config.includeAnswerKey}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, includeAnswerKey: e.target.checked }))
                  }
                  className="accent-red-700"
                />
                <span>مفتاح الحل</span>
              </label>
            </div>
          </label>
        </div>

        {worksheet.error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {worksheet.error}
          </div>
        )}
      </div>

      {/* Live A4 Print Preview */}
      {!worksheet.error && (
        <div className="overflow-x-auto pb-4">
          <div
            className={`print-only-sheet mx-auto bg-white border border-neutral-300 shadow-sm p-6 ${
              config.orientation === 'landscape' ? 'w-[1040px]' : 'w-[760px]'
            }`}
          >
            {/* Sheet Header */}
            <div className="bg-red-700 text-white px-4 py-2.5 flex items-center justify-between">
              <span className="font-mono-math font-bold text-sm tracking-wide">
                SOROBAN MASTER PRO
              </span>
              <span className="font-display font-bold text-sm">{config.title}</span>
            </div>

            <div className="bg-neutral-50 border border-neutral-300 px-4 py-2 mt-2 grid grid-cols-4 gap-2 text-xs text-neutral-800">
              <div>
                <strong>الطالب:</strong> {config.studentName || '....................'}
              </div>
              <div>
                <strong>المعلم:</strong> {config.teacherName || '....................'}
              </div>
              <div>
                <strong>المستوى:</strong>{' '}
                <span className="font-mono-math">L{config.level}</span>
              </div>
              <div>
                <strong>التاريخ:</strong>{' '}
                <span className="font-mono-math">{config.dateStr}</span>
              </div>
            </div>

            {/* Latin Column Headers + Grid (LTR for authentic positional alignment) */}
            <div className="mt-4" dir="ltr">
              <div
                className="grid border-t border-l border-neutral-400"
                style={{
                  gridTemplateColumns: `repeat(${worksheet.columnsCount}, minmax(0, 1fr))`,
                }}
              >
                {worksheet.columnHeaders.map((colLbl) => (
                  <div
                    key={colLbl}
                    className="bg-neutral-100 border-r border-b border-neutral-400 py-1.5 text-center font-mono-math text-xs font-bold text-neutral-900"
                  >
                    {colLbl}
                  </div>
                ))}

                {worksheet.cells.map((cell) => (
                  <div
                    key={cell.index}
                    className="border-r border-b border-neutral-300 p-1.5 flex flex-col justify-between min-h-[112px]"
                  >
                    <div className="text-[10px] font-mono-math text-neutral-400">
                      {cell.index}
                    </div>
                    <div
                      className={`font-mono-math tabular-nums font-bold text-neutral-900 text-right leading-tight space-y-0.5 my-1 px-1 ${
                        config.maxValue >= 10000 ? 'text-[10px]' : 'text-xs'
                      }`}
                    >
                      {cell.verticalLines.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                    <div className="h-6 border border-neutral-400 bg-neutral-50 rounded-xs flex items-center justify-center font-mono-math text-xs font-bold text-red-700">
                      {config.includeAnswerKey ? '' : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Optional Answer Key Preview */}
            {config.includeAnswerKey && (
              <div className="mt-6 pt-4 border-t-2 border-dashed border-neutral-300" dir="ltr">
                <div className="text-xs font-bold text-red-700 mb-2 text-right" dir="rtl">
                  مفتاح الإجابات (يُطبع في صفحة مستقلة عند التصدير إلى PDF):
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 text-[11px] font-mono-math">
                  {worksheet.cells.map((c) => (
                    <div
                      key={c.index}
                      className="border border-neutral-200 bg-neutral-50 px-1.5 py-1 rounded text-center"
                    >
                      <span className="text-neutral-400">{c.index}:</span>{' '}
                      <strong className="text-red-700">{c.exercise.answer}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
