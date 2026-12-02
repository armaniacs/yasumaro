/**
 * modelNotFoundError.ts
 * AI プロバイダの「モデル不在」系失敗の判定 (純関数)。
 *
 * PBI 2026-12-02-04: 保存済みモデル名が退役すると要約と接続テストが
 * 失敗し続けるが、エラー文だけでは利用者に何を直せばいいか伝わらない。
 * 接続テスト結果の失敗行に対して「モデル名が廃止されている可能性」と
 * 「推奨モデルに戻す」の案内を出すかどうかを、provider 非依存に判定する。
 *
 * 条件は PBI の設計どおり 2 つ:
 *   1. エラー文が not found 系の語を含む (Gemini の "models/<id> is not
 *      found"、OpenAI 系の model_not_found / "does not exist" など)
 *   2. エラー文に保存済み (テストで使われた) モデル ID が含まれる
 * 2 を要求するのは、base URL 間違いなどの汎用 404 を「モデルが廃止」と
 * 誤案内しないため。モデル ID が文に名指しされているときだけ、その
 * モデル自体の不在と見なせる。
 */

/** not found 系の語。大文字小文字は呼び出し側で揃えるため小文字のみ。 */
const NOT_FOUND_PATTERNS: readonly RegExp[] = [
  /not[_ -]?found/,
  /does not exist/,
  /do not exist/,
  /no such model/,
  /unknown model/,
  /unsupported model/,
  /invalid model/,
  /decommissioned/,
  /has been retired/,
];

/**
 * メッセージが「モデル不在」系の失敗か判定する。
 *
 * @param message - 接続テスト結果のメッセージ (debug.error なども含めてよい)
 * @param modelId - テストで使われたモデル ID。未知なら常に false。
 */
export function isModelNotFoundError(
  message: string | undefined | null,
  modelId: string | undefined | null,
): boolean {
  if (!message || !modelId) return false;
  const text = message.toLowerCase();
  const id = modelId.trim().toLowerCase();
  if (id === '' || !text.includes(id)) return false;
  return NOT_FOUND_PATTERNS.some((pattern) => pattern.test(text));
}
