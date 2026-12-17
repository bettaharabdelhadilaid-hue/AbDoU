import {
  classifyAddDigitTechnique,
  classifySubDigitTechnique,
  isDirectAddDigit,
  isDirectSubDigit,
} from './sorobanEngine';

export type CurriculumLevelId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type OperationMode = 'add' | 'sub' | 'mixed' | 'mul' | 'div';
export type DifficultyMode = 'beginner' | 'intermediate' | 'advanced';

export interface ExerciseTerm {
  op: '+' | '-' | '×' | '÷';
  value: number;
}

export interface GeneratedExercise {
  id: string;
  level: CurriculumLevelId;
  startValue: number;
  terms: ExerciseTerm[];
  answer: number;
  intermediateValues: number[];
  kind: 'arith' | 'mul' | 'div';
}

export interface ExerciseConfig {
  level: CurriculumLevelId;
  operation: OperationMode;
  count: number;
  termsCount: number;
  minValue: number;
  maxValue: number;
  allowCarry: boolean;
  allowBorrow: boolean;
  allowFiveComplement: boolean;
  difficulty: DifficultyMode;
  timeLimitSeconds?: number;
}

export interface GenerationResult {
  exercises: GeneratedExercise[];
  error?: string;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Checks whether applying `op` (+ or -) with `termVal` to `currentVal` satisfies
 * the strict Soroban rules (direct / five-complement / carry / borrow),
 * including cascading carries/borrows into higher columns.
 */
export function isValidSorobanTransition(
  currentVal: number,
  op: '+' | '-',
  termVal: number,
  rules: {
    allowCarry: boolean;
    allowBorrow: boolean;
    allowFiveComplement: boolean;
  }
): boolean {
  if (termVal <= 0) return false;
  const nextVal = op === '+' ? currentVal + termVal : currentVal - termVal;
  if (nextVal < 0) return false;

  const valStr = Math.trunc(termVal).toString();
  let running = currentVal;

  for (let pos = 0; pos < valStr.length; pos++) {
    const digit = Number(valStr[pos]);
    if (digit === 0) continue;

    const power = valStr.length - 1 - pos;
    const placeMult = 10 ** power;
    const colDigit = Math.floor(running / placeMult) % 10;

    if (op === '+') {
      const tech = classifyAddDigitTechnique(colDigit, digit);
      if (tech === 'five_comp_add') {
        if (!rules.allowFiveComplement) return false;
      } else if (tech === 'ten_comp_add') {
        if (!rules.allowCarry) return false;
        // Check carry +1 into next higher column(s)
        let carryPower = power + 1;
        while (true) {
          const upperMult = 10 ** carryPower;
          const upperDigit = Math.floor(running / upperMult) % 10;
          const upperTech = classifyAddDigitTechnique(upperDigit, 1);
          if (upperTech === 'five_comp_add' && !rules.allowFiveComplement) return false;
          if (upperTech === 'ten_comp_add' || upperTech === 'compound_add') {
            if (!rules.allowCarry) return false;
            carryPower++;
          } else {
            break;
          }
        }
      } else if (tech === 'compound_add') {
        if (!rules.allowCarry || !rules.allowFiveComplement) return false;
        let carryPower = power + 1;
        while (true) {
          const upperMult = 10 ** carryPower;
          const upperDigit = Math.floor(running / upperMult) % 10;
          const upperTech = classifyAddDigitTechnique(upperDigit, 1);
          if (upperTech === 'ten_comp_add' || upperTech === 'compound_add') {
            carryPower++;
          } else {
            break;
          }
        }
      }
      running += digit * placeMult;
    } else {
      const tech = classifySubDigitTechnique(colDigit, digit);
      if (tech === 'five_comp_sub') {
        if (!rules.allowFiveComplement) return false;
      } else if (tech === 'ten_comp_sub') {
        if (!rules.allowBorrow) return false;
        // Check borrow -1 from next higher column(s)
        let borrowPower = power + 1;
        while (true) {
          const upperMult = 10 ** borrowPower;
          const upperDigit = Math.floor(running / upperMult) % 10;
          const upperTech = classifySubDigitTechnique(upperDigit, 1);
          if (upperTech === 'five_comp_sub' && !rules.allowFiveComplement) return false;
          if (upperTech === 'ten_comp_sub' || upperTech === 'compound_sub') {
            if (!rules.allowBorrow) return false;
            borrowPower++;
          } else {
            break;
          }
        }
      } else if (tech === 'compound_sub') {
        if (!rules.allowBorrow || !rules.allowFiveComplement) return false;
      }
      running -= digit * placeMult;
      if (running < 0) return false;
    }
  }

  return true;
}

/**
 * Collects every Soroban technique used across all steps of an arithmetic exercise.
 */
export function getExerciseTechniques(exercise: GeneratedExercise): string[] {
  const techniques = new Set<string>();
  let running = exercise.startValue;
  for (const term of exercise.terms) {
    if (term.op !== '+' && term.op !== '-') continue;
    const valStr = term.value.toString();
    for (let pos = 0; pos < valStr.length; pos++) {
      const digit = Number(valStr[pos]);
      if (digit === 0) continue;
      const power = valStr.length - 1 - pos;
      const placeMult = 10 ** power;
      const colDigit = Math.floor(running / placeMult) % 10;
      if (term.op === '+') {
        techniques.add(classifyAddDigitTechnique(colDigit, digit));
        running += digit * placeMult;
      } else {
        techniques.add(classifySubDigitTechnique(colDigit, digit));
        running -= digit * placeMult;
      }
    }
  }
  return Array.from(techniques);
}

/**
 * Validates every intermediate result and rule constraint of an exercise.
 */
export function validateExercise(
  exercise: GeneratedExercise,
  config: ExerciseConfig
): { valid: boolean; reason?: string } {
  if (exercise.kind === 'mul') {
    if (exercise.terms.length !== 1 || exercise.terms[0].op !== '×') {
      return { valid: false, reason: 'صيغة تمرين الضرب غير صالحة.' };
    }
    if (exercise.startValue * exercise.terms[0].value !== exercise.answer) {
      return { valid: false, reason: 'ناتج الضرب غير مطابق.' };
    }
    return { valid: true };
  }

  if (exercise.kind === 'div') {
    if (exercise.terms.length !== 1 || exercise.terms[0].op !== '÷') {
      return { valid: false, reason: 'صيغة تمرين القسمة غير صالحة.' };
    }
    const divisor = exercise.terms[0].value;
    if (divisor <= 0 || exercise.startValue % divisor !== 0) {
      return { valid: false, reason: 'القسمة يجب أن تكون صحيحة بدون باقٍ.' };
    }
    if (exercise.startValue / divisor !== exercise.answer) {
      return { valid: false, reason: 'ناتج القسمة غير مطابق.' };
    }
    return { valid: true };
  }

  if (exercise.startValue <= 0) {
    return { valid: false, reason: 'العدد الابتدائي يجب أن يكون موجباً.' };
  }

  const effectiveRules = resolveEffectiveRules(config);
  let running = exercise.startValue;

  for (let i = 0; i < exercise.terms.length; i++) {
    const term = exercise.terms[i];
    if (term.op !== '+' && term.op !== '-') {
      return { valid: false, reason: 'معامل حسابي غير مدعوم في الجمع والطرح.' };
    }
    if (term.value < config.minValue || term.value > config.maxValue) {
      return { valid: false, reason: 'قيمة الحد خارج النطاق المسموح.' };
    }
    if (!isValidSorobanTransition(running, term.op, term.value, effectiveRules)) {
      return {
        valid: false,
        reason: `الخطوة ${i + 1} (${running} ${term.op} ${term.value}) تخالف قواعد المستوى.`,
      };
    }
    running = term.op === '+' ? running + term.value : running - term.value;
    if (running < 0) {
      return { valid: false, reason: 'نتيجة وسيطة سالبة غير مسموحة.' };
    }
    if (exercise.intermediateValues[i] !== running) {
      return { valid: false, reason: 'عدم تطابق القيم الوسيطة.' };
    }
  }

  if (running !== exercise.answer) {
    return { valid: false, reason: 'عدم تطابق النتيجة النهائية.' };
  }

  return { valid: true };
}

export function resolveEffectiveRules(config: ExerciseConfig) {
  if (config.level <= 1 || config.difficulty === 'beginner') {
    return {
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
    };
  }
  if (config.level === 2) {
    return {
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: true,
    };
  }
  return {
    allowCarry: config.allowCarry,
    allowBorrow: config.allowBorrow,
    allowFiveComplement: config.allowFiveComplement,
  };
}

export function validateExerciseConfig(config: ExerciseConfig): string | null {
  if (!Number.isInteger(config.count) || config.count < 1 || config.count > 200) {
    return 'عدد التمارين يجب أن يكون بين 1 و 200.';
  }
  if (!Number.isInteger(config.termsCount) || config.termsCount < 2 || config.termsCount > 15) {
    return 'عدد الحدود يجب أن يكون بين 2 و 15.';
  }
  if (!Number.isInteger(config.minValue) || !Number.isInteger(config.maxValue) || config.minValue < 1) {
    return 'الحد الأدنى للأرقام يجب أن يكون 1 على الأقل.';
  }
  if (config.minValue > config.maxValue) {
    return 'الحد الأدنى يجب أن يكون أصغر من أو يساوي الحد الأقصى.';
  }
  if (config.maxValue > 999999) {
    return 'الحد الأقصى المسموح به هو 999999.';
  }
  return null;
}

/**
 * Finds all valid candidate terms for a given running value under the current Soroban constraints.
 */
function findValidStepCandidates(
  running: number,
  allowedOps: Array<'+' | '-'>,
  minValue: number,
  maxValue: number,
  rules: { allowCarry: boolean; allowBorrow: boolean; allowFiveComplement: boolean }
): ExerciseTerm[] {
  const candidates: ExerciseTerm[] = [];
  if (maxValue - minValue <= 200) {
    for (const op of allowedOps) {
      for (let v = minValue; v <= maxValue; v++) {
        if (isValidSorobanTransition(running, op, v, rules)) {
          candidates.push({ op, value: v });
        }
      }
    }
    return candidates;
  }

  // Construct valid multi-digit candidates column-by-column for large ranges (hundreds, thousands, etc.)
  const maxDigits = maxValue.toString().length;
  for (let attempt = 0; attempt < 160 && candidates.length < 24; attempt++) {
    const op = allowedOps[randInt(0, allowedOps.length - 1)];
    let builtVal = 0;
    let tempRunning = running;
    let possible = true;

    for (let power = maxDigits - 1; power >= 0; power--) {
      const mult = 10 ** power;
      const minDigit = builtVal === 0 && minValue >= mult ? Math.floor(minValue / mult) : 0;
      const validDigits: number[] = [];

      for (let d = minDigit; d <= 9; d++) {
        const candidateTotal = builtVal + d * mult;
        if (candidateTotal > maxValue) continue;
        if (power === 0 && candidateTotal < minValue) continue;
        if (d === 0) {
          validDigits.push(0);
          continue;
        }
        if (isValidSorobanTransition(tempRunning, op, d * mult, rules)) {
          validDigits.push(d);
        }
      }

      if (validDigits.length === 0) {
        possible = false;
        break;
      }

      const nonZero = validDigits.filter((d) => d > 0);
      const chosenDigit =
        nonZero.length > 0 && (power === maxDigits - 1 || Math.random() < 0.85)
          ? nonZero[randInt(0, nonZero.length - 1)]
          : validDigits[randInt(0, validDigits.length - 1)];

      builtVal += chosenDigit * mult;
      tempRunning = op === '+' ? tempRunning + chosenDigit * mult : tempRunning - chosenDigit * mult;
    }

    if (
      possible &&
      builtVal >= minValue &&
      builtVal <= maxValue &&
      isValidSorobanTransition(running, op, builtVal, rules)
    ) {
      candidates.push({ op, value: builtVal });
    }
  }

  return candidates;
}

export function generateExercises(config: ExerciseConfig): GenerationResult {
  const configError = validateExerciseConfig(config);
  if (configError) {
    return { exercises: [], error: configError };
  }

  const exercises: GeneratedExercise[] = [];
  const rules = resolveEffectiveRules(config);

  if (config.operation === 'mul') {
    for (let i = 0; i < config.count; i++) {
      const a = randInt(Math.max(2, config.minValue), config.maxValue);
      const bMax = config.difficulty === 'beginner' ? Math.min(9, config.maxValue) : Math.min(99, config.maxValue);
      const b = randInt(2, Math.max(2, bMax));
      const ex: GeneratedExercise = {
        id: `ex-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        level: config.level,
        startValue: a,
        terms: [{ op: '×', value: b }],
        answer: a * b,
        intermediateValues: [a * b],
        kind: 'mul',
      };
      exercises.push(ex);
    }
    return { exercises };
  }

  if (config.operation === 'div') {
    for (let i = 0; i < config.count; i++) {
      const divisor = randInt(2, Math.min(19, Math.max(2, config.maxValue)));
      const quotient = randInt(Math.max(2, config.minValue), Math.max(5, config.maxValue));
      const dividend = divisor * quotient;
      const ex: GeneratedExercise = {
        id: `ex-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        level: config.level,
        startValue: dividend,
        terms: [{ op: '÷', value: divisor }],
        answer: quotient,
        intermediateValues: [quotient],
        kind: 'div',
      };
      exercises.push(ex);
    }
    return { exercises };
  }

  const allowedOps: Array<'+' | '-'> =
    config.operation === 'add'
      ? ['+']
      : config.operation === 'sub'
        ? ['-']
        : ['+', '-'];

  const maxAttemptsPerExercise = 120;

  for (let i = 0; i < config.count; i++) {
    let built: GeneratedExercise | null = null;

    for (let attempt = 0; attempt < maxAttemptsPerExercise; attempt++) {
      // For pure subtraction without borrow, start higher (e.g., 5..9 or maxValue)
      let startValue = randInt(config.minValue, config.maxValue);
      if (config.operation === 'sub' && !rules.allowBorrow && config.maxValue <= 9) {
        startValue = randInt(Math.min(9, Math.max(6, config.minValue)), Math.min(9, config.maxValue));
      } else if (config.operation === 'sub' && rules.allowBorrow) {
        startValue = randInt(
          Math.min(config.maxValue * 2, config.minValue + config.termsCount * config.minValue),
          Math.max(config.maxValue * 2, config.maxValue * config.termsCount)
        );
      }

      let running = startValue;
      const terms: ExerciseTerm[] = [];
      const intermediateValues: number[] = [];
      let failed = false;

      for (let t = 1; t < config.termsCount; t++) {
        const candidates = findValidStepCandidates(
          running,
          allowedOps,
          config.minValue,
          config.maxValue,
          rules
        );

        if (candidates.length === 0) {
          failed = true;
          break;
        }

        // In Level 2 or 3, slightly bias toward target technique so practice is meaningful
        let chosen: ExerciseTerm;
        if (config.level === 2) {
          const fiveCompCandidates = candidates.filter((c) => {
            const d = c.value % 10;
            const cur = running % 10;
            return c.op === '+' ? !isDirectAddDigit(cur, d) : !isDirectSubDigit(cur, d);
          });
          if (fiveCompCandidates.length > 0 && Math.random() < 0.7) {
            chosen = fiveCompCandidates[randInt(0, fiveCompCandidates.length - 1)];
          } else {
            chosen = candidates[randInt(0, candidates.length - 1)];
          }
        } else {
          chosen = candidates[randInt(0, candidates.length - 1)];
        }

        running = chosen.op === '+' ? running + chosen.value : running - chosen.value;
        terms.push(chosen);
        intermediateValues.push(running);
      }

      if (!failed) {
        const candidateEx: GeneratedExercise = {
          id: `ex-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          level: config.level,
          startValue,
          terms,
          answer: running,
          intermediateValues,
          kind: 'arith',
        };
        const check = validateExercise(candidateEx, config);
        if (check.valid) {
          built = candidateEx;
          break;
        }
      }
    }

    if (!built) {
      return {
        exercises: [],
        error:
          'تعذر توليد تمارين مطابقة لهذه القيود الصارمة (مثال: عدد حدود كبير في الطرح دون استلاف). يرجى تقليل عدد الحدود أو توسيع نطاق الأرقام.',
      };
    }

    exercises.push(built);
  }

  return { exercises };
}
