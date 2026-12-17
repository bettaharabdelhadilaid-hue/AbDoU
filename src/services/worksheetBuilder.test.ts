import { describe, it, expect } from 'vitest';
import { getExerciseTechniques } from '../engines/exerciseGenerator';
import { buildWorksheet, WorksheetConfig } from './worksheetBuilder';

describe('A4 Worksheet Matrix Builder', () => {
  const baseConfig: WorksheetConfig = {
    title: 'ورقة تدريب السوروبان',
    studentName: 'أحمد محمد',
    teacherName: 'الأستاذ كريم',
    dateStr: '2026-12-17',
    level: 1,
    operation: 'mixed',
    difficulty: 'beginner',
    orientation: 'portrait',
    preset: 'sixty_ops',
    includeAnswerKey: true,
    minValue: 1,
    maxValue: 9,
  };

  it('builds a 60-operation worksheet with 10 columns A..J and 6 rows', () => {
    const ws = buildWorksheet({ ...baseConfig, preset: 'sixty_ops' });
    expect(ws.error).toBeUndefined();
    expect(ws.columnsCount).toBe(10);
    expect(ws.rowsCount).toBe(6);
    expect(ws.columnHeaders).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']);
    expect(ws.cells).toHaveLength(60);
  });

  it('builds a 10 columns x 5 lines (50 operations) worksheet', () => {
    const ws = buildWorksheet({ ...baseConfig, preset: 'ten_by_five', orientation: 'landscape' });
    expect(ws.error).toBeUndefined();
    expect(ws.columnsCount).toBe(10);
    expect(ws.rowsCount).toBe(5);
    expect(ws.cells).toHaveLength(50);
  });

  it('builds a 4-column A B C D worksheet with 4 vertical terms', () => {
    const ws = buildWorksheet({ ...baseConfig, preset: 'four_vertical_abcd' });
    expect(ws.error).toBeUndefined();
    expect(ws.columnHeaders).toEqual(['A', 'B', 'C', 'D']);
    expect(ws.cells[0].verticalLines).toHaveLength(4);
  });

  it('builds a 6-term vertical worksheet', () => {
    const ws = buildWorksheet({
      ...baseConfig,
      preset: 'six_term_vertical',
      level: 4,
      difficulty: 'advanced',
      minValue: 10,
      maxValue: 99,
    });
    expect(ws.error).toBeUndefined();
    expect(ws.cells[0].verticalLines).toHaveLength(6);
  });

  it('builds a single-column worksheet', () => {
    const ws = buildWorksheet({ ...baseConfig, preset: 'single_column' });
    expect(ws.error).toBeUndefined();
    expect(ws.columnsCount).toBe(1);
    expect(ws.columnHeaders).toEqual(['A']);
    expect(ws.cells).toHaveLength(12);
  });

  it('enforces simple_direct ruleMode without any five or ten complements', () => {
    const ws = buildWorksheet({
      ...baseConfig,
      ruleMode: 'simple_direct',
      preset: 'ten_by_five',
      minValue: 1,
      maxValue: 99,
    });
    expect(ws.error).toBeUndefined();
    expect(ws.cells).toHaveLength(50);
    for (const cell of ws.cells) {
      const techs = getExerciseTechniques(cell.exercise);
      for (const t of techs) {
        expect(['direct_add', 'direct_sub']).toContain(t);
      }
    }
  });

  it('enforces five_complement ruleMode without ten-complement carry or borrow', () => {
    const ws = buildWorksheet({
      ...baseConfig,
      ruleMode: 'five_complement',
      preset: 'ten_by_five',
      minValue: 1,
      maxValue: 99,
    });
    expect(ws.error).toBeUndefined();
    expect(ws.cells).toHaveLength(50);
    for (const cell of ws.cells) {
      const techs = getExerciseTechniques(cell.exercise);
      for (const t of techs) {
        expect(['direct_add', 'direct_sub', 'five_comp_add', 'five_comp_sub']).toContain(t);
      }
    }
  });

  it('enforces ten_complement ruleMode without five-complement or compound steps', () => {
    const ws = buildWorksheet({
      ...baseConfig,
      ruleMode: 'ten_complement',
      preset: 'ten_by_five',
      minValue: 10,
      maxValue: 999,
    });
    expect(ws.error).toBeUndefined();
    expect(ws.cells).toHaveLength(50);
    for (const cell of ws.cells) {
      const techs = getExerciseTechniques(cell.exercise);
      for (const t of techs) {
        expect(['direct_add', 'direct_sub', 'ten_comp_add', 'ten_comp_sub']).toContain(t);
      }
    }
  });

  it('supports compound_all ruleMode with thousands (1000-9999)', () => {
    const ws = buildWorksheet({
      ...baseConfig,
      ruleMode: 'compound_all',
      preset: 'four_vertical_abcd',
      minValue: 1000,
      maxValue: 9999,
    });
    expect(ws.error).toBeUndefined();
    expect(ws.cells).toHaveLength(20);
    for (const cell of ws.cells) {
      expect(cell.exercise.startValue).toBeGreaterThanOrEqual(1000);
      expect(cell.exercise.startValue).toBeLessThanOrEqual(9999);
      for (const term of cell.exercise.terms) {
        expect(term.value).toBeGreaterThanOrEqual(1000);
        expect(term.value).toBeLessThanOrEqual(9999);
      }
    }
  });

  it('supports hundreds of thousands (100000-999999) in worksheets across rule modes', () => {
    for (const ruleMode of ['simple_direct', 'five_complement', 'ten_complement', 'compound_all'] as const) {
      const ws = buildWorksheet({
        ...baseConfig,
        ruleMode,
        preset: 'four_vertical_abcd',
        minValue: 100000,
        maxValue: 999999,
      });
      expect(ws.error).toBeUndefined();
      expect(ws.cells).toHaveLength(20);
      for (const cell of ws.cells) {
        expect(cell.exercise.startValue).toBeGreaterThanOrEqual(100000);
        expect(cell.exercise.startValue).toBeLessThanOrEqual(999999);
        for (const term of cell.exercise.terms) {
          expect(term.value).toBeGreaterThanOrEqual(100000);
          expect(term.value).toBeLessThanOrEqual(999999);
        }
      }
    }
  });
});


