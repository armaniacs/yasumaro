/**
 * modelNotFoundError.test.ts
 * モデル不在系エラー判定の境界テスト (PBI 2026-12-02-04)。
 */
import { describe, it, expect } from 'vitest';
import { isModelNotFoundError } from '../modelNotFoundError.js';

describe('isModelNotFoundError', () => {
  describe('Gemini style messages', () => {
    it('detects the ListModels-style NOT_FOUND wording that contains the model id', () => {
      const message = 'models/gemini-1.5-flash is not found for API version v1beta, or is not supported for generateContent.';
      expect(isModelNotFoundError(message, 'gemini-1.5-flash')).toBe(true);
    });

    it('is case-insensitive on both the message and the model id', () => {
      expect(isModelNotFoundError('MODELS/GEMINI-1.5-FLASH IS NOT FOUND', 'Gemini-1.5-Flash')).toBe(true);
    });
  });

  describe('OpenAI style messages', () => {
    it('detects "does not exist" wording containing the model id', () => {
      const message = "The model 'gpt-3.5-turbo' does not exist or you do not have access to it.";
      expect(isModelNotFoundError(message, 'gpt-3.5-turbo')).toBe(true);
    });

    it('detects the model_not_found error code wording', () => {
      const message = '404 - {"error":{"code":"model_not_found","message":"The model `openai/gpt-oss-20b` does not exist"}}';
      expect(isModelNotFoundError(message, 'openai/gpt-oss-20b')).toBe(true);
    });
  });

  describe('fail-closed boundaries', () => {
    it('does not guide on a generic 404 that never names the model', () => {
      expect(isModelNotFoundError('Request failed with status code 404', 'gemini-1.5-flash')).toBe(false);
    });

    it('does not guide when the model id is absent from an otherwise not-found message', () => {
      expect(isModelNotFoundError('the requested model does not exist', 'gemini-1.5-flash')).toBe(false);
    });

    it('does not guide on unrelated failures even when the model id appears', () => {
      expect(isModelNotFoundError('Invalid API key for gemini-1.5-flash', 'gemini-1.5-flash')).toBe(false);
      expect(isModelNotFoundError('quota exceeded for model gemini-1.5-flash', 'gemini-1.5-flash')).toBe(false);
    });

    it('returns false for an empty model id or empty message', () => {
      expect(isModelNotFoundError('models/ is not found', '')).toBe(false);
      expect(isModelNotFoundError('', 'gemini-1.5-flash')).toBe(false);
    });

    it('returns false for nullish inputs', () => {
      expect(isModelNotFoundError(undefined, 'gemini-1.5-flash')).toBe(false);
      expect(isModelNotFoundError('not found', undefined)).toBe(false);
    });
  });
});
