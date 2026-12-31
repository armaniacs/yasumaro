/**
 * Shared CWE-1236 formula-prefix neutralization for delimited exports.
 *
 * CSV and TSV have historically used different trigger sets: CSV also treats
 * a leading tab or carriage return as a formula trigger, while TSV did not.
 * The format profile keeps that existing output contract in one place so a
 * future rule change cannot land on only one exporter.
 */

export type DelimitedExportFormat = 'csv' | 'tsv';

const FORMULA_TRIGGER_PATTERNS: Record<DelimitedExportFormat, RegExp> = {
  csv: /^[=+\-@\t\r]/,
  tsv: /^[=+\-@]/,
};

/**
 * Prefix a leading formula-trigger character with an apostrophe so a
 * spreadsheet treats the cell as text instead of evaluating it.
 */
export function neutralizeSpreadsheetFormula(value: string, format: DelimitedExportFormat): string {
  return FORMULA_TRIGGER_PATTERNS[format].test(value) ? `'${value}` : value;
}
