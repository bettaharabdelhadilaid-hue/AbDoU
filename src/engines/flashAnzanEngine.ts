import {
  CurriculumLevelId,
  DifficultyMode,
  ExerciseConfig,
  generateExercises,
  GeneratedExercise,
  getExerciseTechniques,
} from './exerciseGenerator';

export type FlashRuleMode =
  | 'simple_direct'
  | 'five_complement'
  | 'ten_complement'
  | 'compound_all';

export interface FlashLevelDefinition {
  id: FlashRuleMode;
  title: string;
  shortLabel: string;
  description: string;
  formulaHint: string;
  level: CurriculumLevelId;
  difficulty: DifficultyMode;
  allowFiveComplement: boolean;
  allowCarry: boolean;
  allowBorrow: boolean;
}

export const FLASH_LEVEL_CATALOG: FlashLevelDefinition[] = [
  {
    id: 'simple_direct',
    title: 'المستوى البسيط (بدون حمل ولا استلاف)',
    shortLabel: 'البسيط المباشر',
    description:
      'تحريك الخرزات مباشرة نحو العارضة وبعيداً عنها فقط، دون استخدام أصدقاء 5 أو أصدقاء 10 ودون أي نتائج سالبة.',
    formulaHint: 'مثال: 2 + 1 + 5 - 3 = 5 (تحريك مباشر في نفس العمود)',
    level: 1,
    difficulty: 'beginner',
    allowFiveComplement: false,
    allowCarry: false,
    allowBorrow: false,
  },
  {
    id: 'five_complement',
    title: 'المركب: أصدقاء الرقم 5 (جمع وطرح)',
    shortLabel: 'أصدقاء 5',
    description:
      'استخدام الخرزة العلوية (5) في الجمع والطرح عبر أصدقاء الخمسة دون حمل أو استلاف من عمود العشرات.',
    formulaHint: '+4 = +5 - 1  |  +3 = +5 - 2  |  -3 = -5 + 2  |  -1 = -5 + 4',
    level: 2,
    difficulty: 'intermediate',
    allowFiveComplement: true,
    allowCarry: false,
    allowBorrow: false,
  },
  {
    id: 'ten_complement',
    title: 'المركب: أصدقاء الرقم 10 (حمل واستلاف)',
    shortLabel: 'أصدقاء 10',
    description:
      'الحمل إلى العشرات والاستلاف منها باستخدام مكملات العشرة الصافية (+10 - المكمل، -10 + المكمل) دون خلط مكملات 5.',
    formulaHint: '+8 = +10 - 2  |  +9 = +10 - 1  |  -7 = -10 + 3  |  -8 = -10 + 2',
    level: 3,
    difficulty: 'advanced',
    allowFiveComplement: false,
    allowCarry: true,
    allowBorrow: true,
  },
  {
    id: 'compound_all',
    title: 'المركب الشامل (أصدقاء 5 و 10 معاً)',
    shortLabel: 'المركب الشامل (5 و 10)',
    description:
      'تحدي متكامل يجمع أصدقاء 5 وأصدقاء 10 والمكملات المركبة للحمل والاستلاف في آنٍ واحد.',
    formulaHint: '+6 = +10 - 5 + 1  |  +7 = +10 - 5 + 2  |  -7 = -10 + 5 - 2',
    level: 6,
    difficulty: 'advanced',
    allowFiveComplement: true,
    allowCarry: true,
    allowBorrow: true,
  },
];

export interface FlashAnzanConfig {
  ruleMode: FlashRuleMode;
  termsCount: number;
  digits: 1 | 2 | 3 | 4 | 5 | 6;
  displayMs: number;
  intervalMs: number;
  operation: 'add' | 'mixed';
}

export interface FlashFrame {
  index: number;
  /** Signed display string, e.g. "+14" or "-5" or "12" for first term */
  displayText: string;
  numericSigned: number;
  startAtMs: number;
  hideAtMs: number;
}

export interface FlashSchedule {
  ruleMode: FlashRuleMode;
  exercise: GeneratedExercise;
  frames: FlashFrame[];
  totalDurationMs: number;
  usedTechniques: string[];
}

export function validateFlashConfig(config: FlashAnzanConfig): string | null {
  if (config.termsCount < 2 || config.termsCount > 25) {
    return 'عدد الحدود في الفلاش أنزان يجب أن يكون بين 2 و 25.';
  }
  if (config.displayMs < 120 || config.displayMs > 5000) {
    return 'مدة عرض الرقم يجب أن تكون بين 120ms و 5000ms.';
  }
  if (config.intervalMs < 50 || config.intervalMs > 3000) {
    return 'مدة الفاصل الزمني يجب أن تكون بين 50ms و 3000ms.';
  }
  return null;
}

function matchesTargetRule(mode: FlashRuleMode, techniques: string[]): boolean {
  if (mode === 'simple_direct') return true;
  if (mode === 'five_complement') {
    return techniques.includes('five_comp_add') || techniques.includes('five_comp_sub');
  }
  if (mode === 'ten_complement') {
    return techniques.includes('ten_comp_add') || techniques.includes('ten_comp_sub');
  }
  return (
    techniques.includes('compound_add') ||
    techniques.includes('compound_sub') ||
    techniques.includes('ten_comp_add') ||
    techniques.includes('ten_comp_sub')
  );
}

export function createFlashSchedule(config: FlashAnzanConfig): {
  schedule?: FlashSchedule;
  error?: string;
} {
  const err = validateFlashConfig(config);
  if (err) return { error: err };

  const levelDef =
    FLASH_LEVEL_CATALOG.find((l) => l.id === config.ruleMode) || FLASH_LEVEL_CATALOG[0];

  const minValue = 10 ** (config.digits - 1);
  const maxValue = 10 ** config.digits - 1;

  const exConfig: ExerciseConfig = {
    level: levelDef.level,
    operation: config.operation,
    count: 1,
    termsCount: config.termsCount,
    minValue,
    maxValue,
    allowCarry: levelDef.allowCarry,
    allowBorrow: levelDef.allowBorrow,
    allowFiveComplement: levelDef.allowFiveComplement,
    difficulty: levelDef.difficulty,
  };

  let chosenExercise: GeneratedExercise | null = null;
  let chosenTechniques: string[] = [];

  for (let attempt = 0; attempt < 20; attempt++) {
    const gen = generateExercises(exConfig);
    if (gen.error || gen.exercises.length === 0) {
      if (attempt === 19) {
        return { error: gen.error || 'تعذر إنشاء تسلسل الفلاش أنزان لهذه الإعدادات.' };
      }
      continue;
    }
    const candidate = gen.exercises[0];
    const techs = getExerciseTechniques(candidate);
    chosenExercise = candidate;
    chosenTechniques = techs;
    if (matchesTargetRule(config.ruleMode, techs)) {
      break;
    }
  }

  if (!chosenExercise) {
    return { error: 'تعذر إنشاء تسلسل الفلاش أنزان.' };
  }

  const frames: FlashFrame[] = [];
  const stepMs = config.displayMs + config.intervalMs;

  frames.push({
    index: 0,
    displayText: `${chosenExercise.startValue}`,
    numericSigned: chosenExercise.startValue,
    startAtMs: 0,
    hideAtMs: config.displayMs,
  });

  chosenExercise.terms.forEach((term, idx) => {
    const frameIndex = idx + 1;
    const startAtMs = frameIndex * stepMs;
    const hideAtMs = startAtMs + config.displayMs;
    frames.push({
      index: frameIndex,
      displayText: term.op === '-' ? `-${term.value}` : `+${term.value}`,
      numericSigned: term.op === '-' ? -term.value : term.value,
      startAtMs,
      hideAtMs,
    });
  });

  const totalDurationMs = frames.length * stepMs;
  return {
    schedule: {
      ruleMode: config.ruleMode,
      exercise: chosenExercise,
      frames,
      totalDurationMs,
      usedTechniques: chosenTechniques,
    },
  };
}

/**
 * Pure deterministic lookup for what should be visible at elapsedMs (measured via performance.now()).
 * Guarantees future frames are NEVER returned before their startAtMs.
 */
export function getActiveFlashFrameAt(
  schedule: FlashSchedule,
  elapsedMs: number
): { status: 'showing'; frame: FlashFrame } | { status: 'blank'; nextIndex: number } | { status: 'done' } {
  if (elapsedMs >= schedule.totalDurationMs) {
    return { status: 'done' };
  }
  for (let i = 0; i < schedule.frames.length; i++) {
    const f = schedule.frames[i];
    if (elapsedMs >= f.startAtMs && elapsedMs < f.hideAtMs) {
      return { status: 'showing', frame: f };
    }
    if (elapsedMs < f.startAtMs) {
      return { status: 'blank', nextIndex: i };
    }
  }
  return { status: 'blank', nextIndex: schedule.frames.length };
}
