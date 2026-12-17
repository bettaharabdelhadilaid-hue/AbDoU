import { describe, it, expect } from 'vitest';
import {
  createEmptySoroban,
  numberToSoroban,
  sorobanToNumber,
  sorobanToBigInt,
  toggleHeavenBead,
  clickEarthBead,
  setColumnDigit,
  isDirectAddDigit,
  isDirectSubDigit,
  classifyAddDigitTechnique,
  classifySubDigitTechnique,
  generateSorobanSteps,
  getColumnDigit,
} from './sorobanEngine';

describe('Soroban Engine — Core Mathematics & Bead Mechanics', () => {
  it('initializes an empty soroban equal to 0', () => {
    const s = createEmptySoroban(9);
    expect(s.columns).toHaveLength(9);
    expect(sorobanToNumber(s)).toBe(0);
  });

  it('accurately encodes and decodes all single digits 0..9', () => {
    for (let d = 0; d <= 9; d++) {
      const state = numberToSoroban(d, 5);
      expect(sorobanToNumber(state)).toBe(d);
      const unitsCol = state.columns[4];
      expect(getColumnDigit(unitsCol)).toBe(d);
      expect(unitsCol.heavenActive).toBe(d >= 5);
      expect(unitsCol.earthActiveCount).toBe(d % 5);
    }
  });

  it('handles multi-column place values and large numbers accurately', () => {
    const testNumbers = [0, 1, 5, 9, 10, 45, 50, 99, 100, 505, 1234, 98765, 1000000, 123456789];
    for (const num of testNumbers) {
      const state = numberToSoroban(num, 9);
      expect(sorobanToNumber(state)).toBe(num);
    }

    const huge = 9876543210123n;
    const wide = numberToSoroban(huge, 13);
    expect(sorobanToBigInt(wide)).toBe(huge);
  });

  it('implements authentic physical earth bead click cascading', () => {
    let s = createEmptySoroban(3); // cols: 0 (hundreds), 1 (tens), 2 (units)
    // Click 3rd earth bead (index 2) on units column -> activates beads 0, 1, 2 => value 3
    s = clickEarthBead(s, 2, 2);
    expect(sorobanToNumber(s)).toBe(3);

    // Click 2nd earth bead (index 1, currently active) -> deactivates 1 and 2 => value 1
    s = clickEarthBead(s, 2, 1);
    expect(sorobanToNumber(s)).toBe(1);

    // Click 4th earth bead (index 3, inactive) -> activates 0..3 => value 4
    s = clickEarthBead(s, 2, 3);
    expect(sorobanToNumber(s)).toBe(4);

    // Toggle heaven bead on units => 4 + 5 = 9
    s = toggleHeavenBead(s, 2);
    expect(sorobanToNumber(s)).toBe(9);

    // Toggle heaven bead on tens => 50 + 9 = 59
    s = toggleHeavenBead(s, 1);
    expect(sorobanToNumber(s)).toBe(59);

    // Click 1st earth bead (index 0) on units (active) => clears all earth beads => 55
    s = clickEarthBead(s, 2, 0);
    expect(sorobanToNumber(s)).toBe(55);
  });

  it('handles setColumnDigit and throws on invalid digits or overflow', () => {
    let s = createEmptySoroban(4);
    s = setColumnDigit(s, 0, 7);
    s = setColumnDigit(s, 3, 8);
    expect(sorobanToNumber(s)).toBe(7008);

    expect(() => numberToSoroban(-1, 5)).toThrow();
    expect(() => numberToSoroban(1000, 3)).toThrow();
    expect(() => setColumnDigit(s, 0, 10)).toThrow();
  });

  it('correctly classifies Direct, 5-Complement, 10-Complement, and Compound techniques', () => {
    // Direct
    expect(isDirectAddDigit(2, 2)).toBe(true);
    expect(isDirectAddDigit(1, 5)).toBe(true);
    expect(isDirectAddDigit(2, 3)).toBe(false); // requires 5-complement (+5 - 2)
    expect(isDirectSubDigit(7, 2)).toBe(true);
    expect(isDirectSubDigit(9, 5)).toBe(true);
    expect(isDirectSubDigit(5, 2)).toBe(false); // requires 5-complement (-5 + 3)

    // Techniques
    expect(classifyAddDigitTechnique(2, 2)).toBe('direct_add');
    expect(classifyAddDigitTechnique(2, 3)).toBe('five_comp_add');
    expect(classifyAddDigitTechnique(4, 8)).toBe('ten_comp_add'); // +10 - 2 (4 >= 2 direct)
    expect(classifyAddDigitTechnique(6, 7)).toBe('compound_add'); // +10 - 5 + 2 (6 - 3 requires 5-comp)

    expect(classifySubDigitTechnique(8, 3)).toBe('direct_sub');
    expect(classifySubDigitTechnique(6, 3)).toBe('five_comp_sub');
    expect(classifySubDigitTechnique(2, 8)).toBe('ten_comp_sub'); // -10 + 2
    expect(classifySubDigitTechnique(3, 7)).toBe('compound_sub'); // -10 + 5 - 2
  });

  it('generates mathematically verified step-by-step demonstrations', () => {
    const steps = generateSorobanSteps(
      27,
      [
        { op: '+', value: 36 },
        { op: '-', value: 18 },
        { op: '+', value: 55 },
      ],
      5
    );
    expect(steps.length).toBeGreaterThan(3);
    const lastStep = steps[steps.length - 1];
    expect(lastStep.afterValue).toBe(100);
    expect(sorobanToNumber(lastStep.state)).toBe(100);
    // Every step's SorobanState matches its afterValue
    for (const step of steps) {
      expect(sorobanToNumber(step.state)).toBe(step.afterValue);
    }
  });
});
