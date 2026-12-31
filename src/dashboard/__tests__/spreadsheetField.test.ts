import { describe, it, expect } from 'vitest';
import { neutralizeSpreadsheetFormula } from '../utils/spreadsheetField.js';

describe('neutralizeSpreadsheetFormula', () => {
  it.each(['=SUM(A1)', '+cmd', '-2+3', '@SUM(A1)'])(
    'neutralizes common formula triggers for both formats: %s',
    (value) => {
      expect(neutralizeSpreadsheetFormula(value, 'csv')).toBe(`'${value}`);
      expect(neutralizeSpreadsheetFormula(value, 'tsv')).toBe(`'${value}`);
    },
  );

  it('preserves the existing CSV-only tab and carriage-return triggers', () => {
    expect(neutralizeSpreadsheetFormula('\tvalue', 'csv')).toBe("'\tvalue");
    expect(neutralizeSpreadsheetFormula('\rvalue', 'csv')).toBe("'\rvalue");
    expect(neutralizeSpreadsheetFormula('\tvalue', 'tsv')).toBe('\tvalue');
    expect(neutralizeSpreadsheetFormula('\rvalue', 'tsv')).toBe('\rvalue');
  });

  it('leaves ordinary and empty values unchanged', () => {
    expect(neutralizeSpreadsheetFormula('plain', 'csv')).toBe('plain');
    expect(neutralizeSpreadsheetFormula('plain', 'tsv')).toBe('plain');
    expect(neutralizeSpreadsheetFormula('', 'csv')).toBe('');
    expect(neutralizeSpreadsheetFormula('', 'tsv')).toBe('');
  });
});
