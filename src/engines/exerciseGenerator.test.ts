import { describe, it, expect } from 'vitest';
import {
  ExerciseConfig,
  generateExercises,
  validateExercise,
  isValidSorobanTransition,
} from './exerciseGenerator';
import {
  createFlashSchedule,
  getActiveFlashFrameAt,
  validateFlashConfig,
} from './flashAnzanEngine';

describe('Exercise Generator & Curriculum Rules', () => {
  it('enforces strict Level 1 Beginner rules (no carry, no borrow, no 5-comp, no negative)', () => {
    const config: ExerciseConfig = {
      level: 1,
      operation: 'mixed',
      count: 50,
      termsCount: 4,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
      difficulty: 'beginner',
    };

    const result = generateExercises(config);
    expect(result.error).toBeUndefined();
    expect(result.exercises).toHaveLength(50);

    for (const ex of result.exercises) {
      const check = validateExercise(ex, config);
      expect(check.valid).toBe(true);
      expect(ex.startValue).toBeGreaterThan(0);
      for (const inter of ex.intermediateValues) {
        expect(inter).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('rejects invalid Level 1 transitions such as 2+3, 4+1, 3+8, 4-7', () => {
    const beginnerRules = {
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
    };
    // 2 + 3 requires 5-complement
    expect(isValidSorobanTransition(2, '+', 3, beginnerRules)).toBe(false);
    // 4 + 1 requires 5-complement
    expect(isValidSorobanTransition(4, '+', 1, beginnerRules)).toBe(false);
    // 3 + 8 requires carry
    expect(isValidSorobanTransition(3, '+', 8, beginnerRules)).toBe(false);
    // 4 - 7 is negative
    expect(isValidSorobanTransition(4, '-', 7, beginnerRules)).toBe(false);
    // Valid Level 1 transitions:
    expect(isValidSorobanTransition(7, '-', 2, beginnerRules)).toBe(true);
    expect(isValidSorobanTransition(9, '-', 5, beginnerRules)).toBe(true);
    expect(isValidSorobanTransition(1, '+', 3, beginnerRules)).toBe(true);
    expect(isValidSorobanTransition(2, '+', 5, beginnerRules)).toBe(true);
  });

  it('generates valid Level 2 Five-Complement exercises with no carrying/borrowing', () => {
    const config: ExerciseConfig = {
      level: 2,
      operation: 'mixed',
      count: 30,
      termsCount: 4,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: true,
      difficulty: 'intermediate',
    };
    const result = generateExercises(config);
    expect(result.error).toBeUndefined();
    expect(result.exercises).toHaveLength(30);
    for (const ex of result.exercises) {
      expect(validateExercise(ex, config).valid).toBe(true);
    }
  });

  it('generates valid Level 3 & Level 4 multi-term exercises with 6+ terms', () => {
    const config: ExerciseConfig = {
      level: 4,
      operation: 'mixed',
      count: 20,
      termsCount: 6,
      minValue: 10,
      maxValue: 99,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
    };
    const result = generateExercises(config);
    expect(result.error).toBeUndefined();
    expect(result.exercises).toHaveLength(20);
    for (const ex of result.exercises) {
      expect(ex.terms).toHaveLength(5); // startValue + 5 terms = 6 numbers total
      expect(validateExercise(ex, config).valid).toBe(true);
    }
  });

  it('generates mathematically verified Level 7 multiplication & division exercises', () => {
    const mulCfg: ExerciseConfig = {
      level: 7,
      operation: 'mul',
      count: 15,
      termsCount: 2,
      minValue: 12,
      maxValue: 99,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
    };
    const mulRes = generateExercises(mulCfg);
    expect(mulRes.exercises).toHaveLength(15);
    for (const ex of mulRes.exercises) {
      expect(validateExercise(ex, mulCfg).valid).toBe(true);
      expect(ex.startValue * ex.terms[0].value).toBe(ex.answer);
    }

    const divCfg: ExerciseConfig = { ...mulCfg, operation: 'div' };
    const divRes = generateExercises(divCfg);
    expect(divRes.exercises).toHaveLength(15);
    for (const ex of divRes.exercises) {
      expect(validateExercise(ex, divCfg).valid).toBe(true);
      expect(ex.startValue / ex.terms[0].value).toBe(ex.answer);
    }
  });

  it('returns clear configuration errors for invalid boundaries', () => {
    const badCfg: ExerciseConfig = {
      level: 1,
      operation: 'add',
      count: 5,
      termsCount: 3,
      minValue: 20,
      maxValue: 10,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
      difficulty: 'beginner',
    };
    const res = generateExercises(badCfg);
    expect(res.exercises).toHaveLength(0);
    expect(res.error).toBeTruthy();
  });
});

describe('Flash Anzan Timing & All-Levels Rule Engine', () => {
  it('validates configuration bounds', () => {
    expect(
      validateFlashConfig({
        ruleMode: 'five_complement',
        termsCount: 5,
        digits: 1,
        displayMs: 500,
        intervalMs: 200,
        operation: 'mixed',
      })
    ).toBeNull();

    expect(
      validateFlashConfig({
        ruleMode: 'simple_direct',
        termsCount: 5,
        digits: 1,
        displayMs: 40, // too fast
        intervalMs: 200,
        operation: 'add',
      })
    ).toBeTruthy();
  });

  it('enforces cascading 5-complement checks when carrying into tens (49 + 2)', () => {
    // 49 + 2 carries +1 into 4 -> 5, which requires 5-complement in tens!
    expect(
      isValidSorobanTransition(49, '+', 2, {
        allowCarry: true,
        allowBorrow: true,
        allowFiveComplement: false,
      })
    ).toBe(false);

    expect(
      isValidSorobanTransition(49, '+', 2, {
        allowCarry: true,
        allowBorrow: true,
        allowFiveComplement: true,
      })
    ).toBe(true);
  });

  it('generates valid Flash Anzan schedules across all 4 Soroban levels', () => {
    // 1. Simple Direct (no carry, no borrow, no 5-comp)
    const simple = createFlashSchedule({
      ruleMode: 'simple_direct',
      termsCount: 5,
      digits: 1,
      displayMs: 600,
      intervalMs: 200,
      operation: 'mixed',
    });
    expect(simple.error).toBeUndefined();
    expect(simple.schedule).toBeDefined();
    expect(
      simple.schedule!.usedTechniques.every((t) => t === 'direct_add' || t === 'direct_sub')
    ).toBe(true);

    // 2. Five-Complement (no 10-carry, no 10-borrow)
    const fiveComp = createFlashSchedule({
      ruleMode: 'five_complement',
      termsCount: 5,
      digits: 1,
      displayMs: 600,
      intervalMs: 200,
      operation: 'mixed',
    });
    expect(fiveComp.error).toBeUndefined();
    expect(fiveComp.schedule).toBeDefined();
    expect(
      fiveComp.schedule!.usedTechniques.every(
        (t) =>
          t === 'direct_add' ||
          t === 'direct_sub' ||
          t === 'five_comp_add' ||
          t === 'five_comp_sub'
      )
    ).toBe(true);

    // 3. Ten-Complement (carry & borrow without 5-complement)
    const tenComp = createFlashSchedule({
      ruleMode: 'ten_complement',
      termsCount: 5,
      digits: 1,
      displayMs: 600,
      intervalMs: 200,
      operation: 'mixed',
    });
    expect(tenComp.error).toBeUndefined();
    expect(tenComp.schedule).toBeDefined();
    expect(
      tenComp.schedule!.usedTechniques.every(
        (t) =>
          t === 'direct_add' ||
          t === 'direct_sub' ||
          t === 'ten_comp_add' ||
          t === 'ten_comp_sub'
      )
    ).toBe(true);

    // 4. Compound All (5 + 10 complements)
    const compound = createFlashSchedule({
      ruleMode: 'compound_all',
      termsCount: 6,
      digits: 2,
      displayMs: 500,
      intervalMs: 200,
      operation: 'mixed',
    });
    expect(compound.error).toBeUndefined();
    expect(compound.schedule).toBeDefined();
  });

  it('computes strict non-overlapping display and interval frames', () => {
    const { schedule, error } = createFlashSchedule({
      ruleMode: 'compound_all',
      termsCount: 4,
      digits: 2,
      displayMs: 600,
      intervalMs: 200,
      operation: 'mixed',
    });
    expect(error).toBeUndefined();
    expect(schedule).toBeDefined();
    if (!schedule) return;

    expect(schedule.frames).toHaveLength(4);
    expect(schedule.totalDurationMs).toBe(4 * (600 + 200));

    // At t=0ms -> Frame 0 showing
    const at0 = getActiveFlashFrameAt(schedule, 0);
    expect(at0.status).toBe('showing');
    if (at0.status === 'showing') expect(at0.frame.index).toBe(0);

    // At t=650ms -> Blank interval before Frame 1
    const at650 = getActiveFlashFrameAt(schedule, 650);
    expect(at650.status).toBe('blank');

    // At t=850ms -> Frame 1 showing
    const at850 = getActiveFlashFrameAt(schedule, 850);
    expect(at850.status).toBe('showing');
    if (at850.status === 'showing') expect(at850.frame.index).toBe(1);

    // At t=3200ms -> Done
    const atEnd = getActiveFlashFrameAt(schedule, 3200);
    expect(atEnd.status).toBe('done');
  });

  it('supports 4-digit thousands (1000-9999) across Simple, Friends of 5, Friends of 10, and Compound Flash Anzan', () => {
    for (const ruleMode of ['simple_direct', 'five_complement', 'ten_complement', 'compound_all'] as const) {
      const res = createFlashSchedule({
        ruleMode,
        termsCount: 5,
        digits: 4,
        displayMs: 600,
        intervalMs: 200,
        operation: 'mixed',
      });
      expect(res.error).toBeUndefined();
      expect(res.schedule).toBeDefined();
      const ex = res.schedule!.exercise;
      expect(ex.startValue).toBeGreaterThanOrEqual(1000);
      expect(ex.startValue).toBeLessThanOrEqual(9999);
      for (const term of ex.terms) {
        expect(term.value).toBeGreaterThanOrEqual(1000);
        expect(term.value).toBeLessThanOrEqual(9999);
      }
      for (const inter of ex.intermediateValues) {
        expect(inter).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('supports 5-digit tens of thousands (10000-99999) and 6-digit hundreds of thousands (100000-999999)', () => {
    for (const digits of [5, 6] as const) {
      const minExpected = 10 ** (digits - 1);
      const maxExpected = 10 ** digits - 1;
      for (const ruleMode of ['simple_direct', 'five_complement', 'ten_complement', 'compound_all'] as const) {
        const res = createFlashSchedule({
          ruleMode,
          termsCount: 5,
          digits,
          displayMs: 600,
          intervalMs: 200,
          operation: 'mixed',
        });
        expect(res.error).toBeUndefined();
        expect(res.schedule).toBeDefined();
        const ex = res.schedule!.exercise;
        expect(ex.startValue).toBeGreaterThanOrEqual(minExpected);
        expect(ex.startValue).toBeLessThanOrEqual(maxExpected);
        for (const term of ex.terms) {
          expect(term.value).toBeGreaterThanOrEqual(minExpected);
          expect(term.value).toBeLessThanOrEqual(maxExpected);
        }
        for (const inter of ex.intermediateValues) {
          expect(inter).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});

