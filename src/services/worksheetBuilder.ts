import {
  CurriculumLevelId,
  DifficultyMode,
  ExerciseConfig,
  GeneratedExercise,
  generateExercises,
  OperationMode,
} from '../engines/exerciseGenerator';

export type WorksheetOrientation = 'portrait' | 'landscape';
export type WorksheetLayoutPreset =
  | 'sixty_ops'
  | 'ten_by_five'
  | 'four_vertical_abcd'
  | 'six_term_vertical'
  | 'single_column';

export type FlashRuleMode =
  | 'simple_direct'
  | 'five_complement'
  | 'ten_complement'
  | 'compound_all';

export interface WorksheetConfig {
  title: string;
  studentName: string;
  teacherName: string;
  dateStr: string;
  level: CurriculumLevelId;
  ruleMode?: FlashRuleMode;
  operation: OperationMode;
  difficulty: DifficultyMode;
  orientation: WorksheetOrientation;
  preset: WorksheetLayoutPreset;
  includeAnswerKey: boolean;
  minValue: number;
  maxValue: number;
}

export interface WorksheetCell {
  index: number;
  columnLabel: string;
  exercise: GeneratedExercise;
  /** Vertical formatted rows (e.g. [" 24", "+15", "- 8", "+12"]) */
  verticalLines: string[];
}

export interface BuiltWorksheet {
  config: WorksheetConfig;
  columnsCount: number;
  rowsCount: number;
  columnHeaders: string[];
  cells: WorksheetCell[];
  error?: string;
}

const LATIN_COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

export function getPresetGeometry(preset: WorksheetLayoutPreset): {
  columnsCount: number;
  rowsCount: number;
  termsCount: number;
  totalOps: number;
} {
  switch (preset) {
    case 'sixty_ops':
      return { columnsCount: 10, rowsCount: 6, termsCount: 4, totalOps: 60 };
    case 'ten_by_five':
      return { columnsCount: 10, rowsCount: 5, termsCount: 4, totalOps: 50 };
    case 'four_vertical_abcd':
      return { columnsCount: 4, rowsCount: 5, termsCount: 4, totalOps: 20 };
    case 'six_term_vertical':
      return { columnsCount: 5, rowsCount: 4, termsCount: 6, totalOps: 20 };
    case 'single_column':
      return { columnsCount: 1, rowsCount: 12, termsCount: 4, totalOps: 12 };
  }
}

export function formatExerciseLines(ex: GeneratedExercise): string[] {
  if (ex.kind === 'mul' || ex.kind === 'div') {
    return [`${ex.startValue} ${ex.terms[0].op} ${ex.terms[0].value}`];
  }
  const lines: string[] = [`${ex.startValue}`];
  for (const t of ex.terms) {
    lines.push(t.op === '-' ? `-${t.value}` : `+${t.value}`);
  }
  return lines;
}

export function buildWorksheet(config: WorksheetConfig): BuiltWorksheet {
  const geom = getPresetGeometry(config.preset);

  let effectiveLevel = config.level;
  let effectiveDifficulty = config.difficulty;
  let allowCarry = config.level >= 3 && config.difficulty !== 'beginner';
  let allowBorrow = config.level >= 3 && config.difficulty !== 'beginner';
  let allowFiveComplement = config.level >= 2 && config.difficulty !== 'beginner';

  if (config.ruleMode === 'simple_direct') {
    effectiveLevel = 1;
    effectiveDifficulty = 'beginner';
    allowCarry = false;
    allowBorrow = false;
    allowFiveComplement = false;
  } else if (config.ruleMode === 'five_complement') {
    effectiveLevel = 2;
    effectiveDifficulty = 'intermediate';
    allowCarry = false;
    allowBorrow = false;
    allowFiveComplement = true;
  } else if (config.ruleMode === 'ten_complement') {
    effectiveLevel = 3;
    effectiveDifficulty = 'advanced';
    allowCarry = true;
    allowBorrow = true;
    allowFiveComplement = false;
  } else if (config.ruleMode === 'compound_all') {
    effectiveLevel = 4;
    effectiveDifficulty = 'advanced';
    allowCarry = true;
    allowBorrow = true;
    allowFiveComplement = true;
  }

  const exConfig: ExerciseConfig = {
    level: effectiveLevel,
    operation: config.operation,
    count: geom.totalOps,
    termsCount: config.operation === 'mul' || config.operation === 'div' ? 2 : geom.termsCount,
    minValue: config.minValue,
    maxValue: config.maxValue,
    allowCarry,
    allowBorrow,
    allowFiveComplement,
    difficulty: effectiveDifficulty,
  };

  const gen = generateExercises(exConfig);
  const columnHeaders = LATIN_COLUMNS.slice(0, geom.columnsCount);

  if (gen.error || gen.exercises.length === 0) {
    return {
      config,
      columnsCount: geom.columnsCount,
      rowsCount: geom.rowsCount,
      columnHeaders,
      cells: [],
      error: gen.error || 'تعذر توليد ورقة العمل.',
    };
  }

  const cells: WorksheetCell[] = gen.exercises.map((ex, idx) => ({
    index: idx + 1,
    columnLabel: columnHeaders[idx % geom.columnsCount],
    exercise: ex,
    verticalLines: formatExerciseLines(ex),
  }));

  return {
    config,
    columnsCount: geom.columnsCount,
    rowsCount: geom.rowsCount,
    columnHeaders,
    cells,
  };
}
