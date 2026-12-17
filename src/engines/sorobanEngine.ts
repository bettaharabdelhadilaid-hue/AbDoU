export interface SorobanColumn {
  /** Upper bead worth 5. True when pushed down against the reckoning bar. */
  heavenActive: boolean;
  /** Number of lower beads (0..4) pushed up against the reckoning bar, worth 1 each. */
  earthActiveCount: 0 | 1 | 2 | 3 | 4;
}

export interface SorobanState {
  columns: SorobanColumn[];
}

export type SorobanTechnique =
  | 'init'
  | 'direct_add'
  | 'direct_sub'
  | 'five_comp_add'
  | 'five_comp_sub'
  | 'ten_comp_add'
  | 'ten_comp_sub'
  | 'compound_add'
  | 'compound_sub';

export interface SorobanStep {
  stepIndex: number;
  termIndex: number;
  placePower: number;
  columnIndex: number;
  technique: SorobanTechnique;
  arabicTitle: string;
  arabicExplanation: string;
  beforeValue: number;
  afterValue: number;
  state: SorobanState;
  highlightedColumn: number;
}

export const PLACE_LABELS_AR: Record<number, string> = {
  0: 'الآحاد',
  1: 'العشرات',
  2: 'المئات',
  3: 'الآلاف',
  4: 'عشرات الآلاف',
  5: 'مئات الآلاف',
  6: 'الملايين',
  7: 'عشرات الملايين',
  8: 'مئات الملايين',
  9: 'المليارات',
  10: 'عشرات المليارات',
  11: 'مئات المليارات',
  12: 'التريليونات',
};

export function createEmptySoroban(columnsCount = 9): SorobanState {
  if (!Number.isInteger(columnsCount) || columnsCount < 1 || columnsCount > 15) {
    throw new Error(`Invalid columnsCount: ${columnsCount}. Must be between 1 and 15.`);
  }
  return {
    columns: Array.from({ length: columnsCount }, () => ({
      heavenActive: false,
      earthActiveCount: 0,
    })),
  };
}

export function cloneSoroban(state: SorobanState): SorobanState {
  return {
    columns: state.columns.map((c) => ({
      heavenActive: c.heavenActive,
      earthActiveCount: c.earthActiveCount,
    })),
  };
}

export function getColumnDigit(column: SorobanColumn): number {
  const earth = column.earthActiveCount;
  if (earth < 0 || earth > 4) {
    throw new Error(`Invalid earthActiveCount: ${earth}`);
  }
  return (column.heavenActive ? 5 : 0) + earth;
}

export function digitToColumn(digit: number): SorobanColumn {
  if (!Number.isInteger(digit) || digit < 0 || digit > 9) {
    throw new Error(`Invalid Soroban digit: ${digit}. Expected integer 0..9.`);
  }
  return {
    heavenActive: digit >= 5,
    earthActiveCount: (digit % 5) as 0 | 1 | 2 | 3 | 4,
  };
}

/**
 * Converts a SorobanState into its exact numerical value.
 * Column 0 is the most significant digit (leftmost); last column is units (10^0).
 */
export function sorobanToNumber(state: SorobanState): number {
  let total = 0;
  for (let i = 0; i < state.columns.length; i++) {
    total = total * 10 + getColumnDigit(state.columns[i]);
  }
  return total;
}

/**
 * Converts a SorobanState into a BigInt for arbitrarily wide abaci.
 */
export function sorobanToBigInt(state: SorobanState): bigint {
  let total = 0n;
  for (let i = 0; i < state.columns.length; i++) {
    total = total * 10n + BigInt(getColumnDigit(state.columns[i]));
  }
  return total;
}

/**
 * Encodes a non-negative integer into a SorobanState of `columnsCount` rods.
 */
export function numberToSoroban(value: number | bigint, columnsCount = 9): SorobanState {
  const bigVal = typeof value === 'bigint' ? value : BigInt(Math.trunc(value));
  if (bigVal < 0n) {
    throw new Error('Soroban cannot represent negative numbers directly.');
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error('Value must be finite.');
  }
  const maxPossible = 10n ** BigInt(columnsCount) - 1n;
  if (bigVal > maxPossible) {
    throw new Error(
      `Value ${bigVal.toString()} exceeds capacity of ${columnsCount} Soroban columns.`
    );
  }

  const str = bigVal.toString().padStart(columnsCount, '0');
  const columns: SorobanColumn[] = [];
  for (let i = 0; i < columnsCount; i++) {
    columns.push(digitToColumn(Number(str[i])));
  }
  return { columns };
}

/**
 * Toggles the heaven (5-value) bead on a specific column.
 */
export function toggleHeavenBead(state: SorobanState, colIndex: number): SorobanState {
  if (colIndex < 0 || colIndex >= state.columns.length) {
    throw new Error(`Column index ${colIndex} out of bounds.`);
  }
  const next = cloneSoroban(state);
  next.columns[colIndex].heavenActive = !next.columns[colIndex].heavenActive;
  return next;
}

/**
 * Clicks an earth bead (index 0 = top bead nearest reckoning bar, index 3 = bottom bead).
 * Authentic physical Soroban behavior:
 * - If bead is inactive (beadIndex >= earthActiveCount): activates it and all beads above it (new count = beadIndex + 1).
 * - If bead is active (beadIndex < earthActiveCount): deactivates it and all beads below it (new count = beadIndex).
 */
export function clickEarthBead(
  state: SorobanState,
  colIndex: number,
  beadIndex: 0 | 1 | 2 | 3
): SorobanState {
  if (colIndex < 0 || colIndex >= state.columns.length) {
    throw new Error(`Column index ${colIndex} out of bounds.`);
  }
  if (beadIndex < 0 || beadIndex > 3) {
    throw new Error(`Earth bead index ${beadIndex} out of bounds.`);
  }
  const next = cloneSoroban(state);
  const currentCount = next.columns[colIndex].earthActiveCount;
  if (beadIndex < currentCount) {
    next.columns[colIndex].earthActiveCount = beadIndex as 0 | 1 | 2 | 3 | 4;
  } else {
    next.columns[colIndex].earthActiveCount = (beadIndex + 1) as 0 | 1 | 2 | 3 | 4;
  }
  return next;
}

export function setColumnDigit(
  state: SorobanState,
  colIndex: number,
  digit: number
): SorobanState {
  if (colIndex < 0 || colIndex >= state.columns.length) {
    throw new Error(`Column index ${colIndex} out of bounds.`);
  }
  const next = cloneSoroban(state);
  next.columns[colIndex] = digitToColumn(digit);
  return next;
}

/**
 * Checks whether adding `digit` (0..9) to a column currently holding `currentDigit` (0..9)
 * can be performed purely with Direct bead movement (no 5-complement, no 10-complement).
 */
export function isDirectAddDigit(currentDigit: number, addDigit: number): boolean {
  const curH = currentDigit >= 5 ? 1 : 0;
  const curE = currentDigit % 5;
  const addH = addDigit >= 5 ? 1 : 0;
  const addE = addDigit % 5;
  return curH + addH <= 1 && curE + addE <= 4;
}

/**
 * Checks whether subtracting `digit` (0..9) from a column currently holding `currentDigit` (0..9)
 * can be performed purely with Direct bead movement (no 5-complement, no 10-complement).
 */
export function isDirectSubDigit(currentDigit: number, subDigit: number): boolean {
  const curH = currentDigit >= 5 ? 1 : 0;
  const curE = currentDigit % 5;
  const subH = subDigit >= 5 ? 1 : 0;
  const subE = subDigit % 5;
  return curH >= subH && curE >= subE;
}

/**
 * Classifies the exact Soroban technique needed for adding `d` (1..9) to a single column digit `cur` (0..9).
 */
export function classifyAddDigitTechnique(cur: number, d: number): SorobanTechnique {
  if (isDirectAddDigit(cur, d)) return 'direct_add';
  if (cur + d < 10) return 'five_comp_add';
  // Carry needed (cur + d >= 10)
  // Pure 10-comp: subtract (10 - d) directly from current digit
  const comp10 = 10 - d;
  if (isDirectSubDigit(cur, comp10)) return 'ten_comp_add';
  return 'compound_add';
}

/**
 * Classifies the exact Soroban technique needed for subtracting `d` (1..9) from a single column digit `cur` (0..9).
 */
export function classifySubDigitTechnique(cur: number, d: number): SorobanTechnique {
  if (isDirectSubDigit(cur, d)) return 'direct_sub';
  if (cur - d >= 0) return 'five_comp_sub';
  // Borrow needed (cur - d < 0)
  const comp10 = 10 - d;
  if (isDirectAddDigit(cur, comp10)) return 'ten_comp_sub';
  return 'compound_sub';
}

/**
 * Generates an authentic step-by-step Soroban visual guide for a sequence of terms.
 * Example: startValue = 2, ops = [{ op: '+', value: 4 }, { op: '+', value: 7 }]
 */
export function generateSorobanSteps(
  startValue: number,
  operations: Array<{ op: '+' | '-'; value: number }>,
  columnsCount = 9
): SorobanStep[] {
  const steps: SorobanStep[] = [];
  let currentVal = startValue;
  let stepCounter = 0;

  steps.push({
    stepIndex: stepCounter++,
    termIndex: 0,
    placePower: 0,
    columnIndex: columnsCount - 1,
    technique: 'init',
    arabicTitle: 'تهيئة المعداد',
    arabicExplanation: `تمثيل العدد الابتدائي ${startValue} على المعداد.`,
    beforeValue: 0,
    afterValue: currentVal,
    state: numberToSoroban(currentVal, columnsCount),
    highlightedColumn: columnsCount - 1,
  });

  operations.forEach((item, idx) => {
    const termIndex = idx + 1;
    const valStr = Math.abs(item.value).toString();
    // In Japanese Soroban, multi-digit terms are applied from highest place value (left) to units (right)
    for (let pos = 0; pos < valStr.length; pos++) {
      const digit = Number(valStr[pos]);
      if (digit === 0) continue;

      const power = valStr.length - 1 - pos;
      const colIndex = columnsCount - 1 - power;
      const placeMultiplier = 10 ** power;
      const placeName = PLACE_LABELS_AR[power] || `10^${power}`;

      const stateBefore = numberToSoroban(currentVal, columnsCount);
      const colDigitBefore = getColumnDigit(stateBefore.columns[colIndex]);
      const beforeValue = currentVal;

      let technique: SorobanTechnique;
      let arabicTitle = '';
      let arabicExplanation = '';

      if (item.op === '+') {
        technique = classifyAddDigitTechnique(colDigitBefore, digit);
        currentVal += digit * placeMultiplier;

        switch (technique) {
          case 'direct_add':
            arabicTitle = `جمع مباشر في عمود ${placeName}`;
            arabicExplanation = `نضيف ${digit} مباشرة بتحريك الخرزات نحو العارضة في عمود ${placeName}.`;
            break;
          case 'five_comp_add': {
            const comp5 = 5 - digit;
            arabicTitle = `أصدقاء الخمسة (+${digit} = +5 - ${comp5})`;
            arabicExplanation = `الخرزات السفلية لا تكفي في ${placeName}، نُنزِل خرزة الـ 5 ونُبعِد ${comp5} من الخرزات السفلية.`;
            break;
          }
          case 'ten_comp_add': {
            const comp10 = 10 - digit;
            arabicTitle = `أصدقاء العشرة (+${digit} = +10 - ${comp10})`;
            arabicExplanation = `نطرح ${comp10} من عمود ${placeName} ونُضيف 1 إلى العمود المجاور يساراً (حمل العشرة).`;
            break;
          }
          case 'compound_add': {
            const comp10 = 10 - digit;
            const earthDiff = digit - 5;
            arabicTitle = `مكمل مركب (+${digit} = +10 - 5 + ${earthDiff})`;
            arabicExplanation = `بما أن طرح ${comp10} غير مباشر، نرفع خرزة الـ 5 (+${earthDiff} خرزات سفلية) ونضيف 1 للعمود المجاور يساراً.`;
            break;
          }
          default:
            arabicTitle = 'جمع';
            arabicExplanation = `إضافة ${digit}`;
        }
      } else {
        technique = classifySubDigitTechnique(colDigitBefore, digit);
        currentVal -= digit * placeMultiplier;
        if (currentVal < 0) {
          throw new Error('Soroban step resulted in negative intermediate value.');
        }

        switch (technique) {
          case 'direct_sub':
            arabicTitle = `طرح مباشر في عمود ${placeName}`;
            arabicExplanation = `نطرح ${digit} مباشرة بإبعاد الخرزات عن العارضة في عمود ${placeName}.`;
            break;
          case 'five_comp_sub': {
            const comp5 = 5 - digit;
            arabicTitle = `أصدقاء الخمسة (-${digit} = -5 + ${comp5})`;
            arabicExplanation = `نرفع خرزة الـ 5 في عمود ${placeName} ونُقرِّب ${comp5} خرزات سفلية نحو العارضة.`;
            break;
          }
          case 'ten_comp_sub': {
            const comp10 = 10 - digit;
            arabicTitle = `أصدقاء العشرة (-${digit} = -10 + ${comp10})`;
            arabicExplanation = `نستلف 1 من العمود المجاور يساراً ونضيف ${comp10} في عمود ${placeName}.`;
            break;
          }
          case 'compound_sub': {
            const earthDiff = digit - 5;
            arabicTitle = `مكمل مركب (-${digit} = -10 + 5 - ${earthDiff})`;
            arabicExplanation = `نستلف 1 من العمود المجاور يساراً، نُنزل خرزة الـ 5، ونبعد ${earthDiff} خرزات سفلية في عمود ${placeName}.`;
            break;
          }
          default:
            arabicTitle = 'طرح';
            arabicExplanation = `طرح ${digit}`;
        }
      }

      steps.push({
        stepIndex: stepCounter++,
        termIndex,
        placePower: power,
        columnIndex: colIndex,
        technique,
        arabicTitle,
        arabicExplanation,
        beforeValue,
        afterValue: currentVal,
        state: numberToSoroban(currentVal, columnsCount),
        highlightedColumn: colIndex,
      });
    }
  });

  return steps;
}
