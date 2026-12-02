/**
 * modelReset.ts (dashboard)
 * 「推奨モデルに戻す」の意図マーカー管理 (PBI 2026-12-02-04)。
 *
 * リセットは保存パイプライン 1 本道に乗せる: このモジュールはストレージに
 * 書かない。ボタンの click がモデル欄に data-model-reset-pending を付けて
 * 値を空にし、settingsPipeline の保存がマーカーを検出すると当該キーを
 * null で書く (provider 構築時の ?? フォールバックが既定モデルに落ちる)。
 *
 * null を使う理由: GeminiProvider / generic OpenAI のフォールバックは
 * null・未存在にのみ効き、空文字はそのまま使われるため。空文字を書くと
 * 要約が必ず失敗する (PBI の落とし穴)。空欄保存の既存ガード
 * (settingsPipeline) は誤操作保護として維持し、マーカー付きの明示的操作
 * だけが例外として通る。
 *
 * A レイアウトと B アコーディオンの両方に同じ storageKey の input が
 * 存在しうるため、操作と収集は全 input を対象にする。
 */

/** モデル欄に付くリセット意図マーカー。 */
export const MODEL_RESET_MARKER = 'data-model-reset-pending';

/**
 * 当該 storageKey に束縛された全 input をマークして空にする。
 * 欄が空になると推奨モデルのプレースホルダが見える。
 */
export function requestModelReset(storageKey: string): void {
  const inputs = document.querySelectorAll<HTMLInputElement>(`[data-storage-key="${storageKey}"]`);
  for (const el of inputs) {
    el.setAttribute(MODEL_RESET_MARKER, 'true');
    el.value = '';
  }
}

/**
 * コンテナ内のマーカー付き input の storageKey を重複なく集める。
 * settingsPipeline が保存ガードの直前に読み、該当キーを null で書く。
 */
export function collectModelResetKeys(container: HTMLElement): string[] {
  const keys: string[] = [];
  for (const el of container.querySelectorAll<HTMLInputElement>(`[${MODEL_RESET_MARKER}]`)) {
    const key = el.getAttribute('data-storage-key');
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

/**
 * 全マーカーを外す。settingsPipeline が保存の成功後に呼ぶ。保存に失敗した
 * ときはマーカーが残り、再保存で意図が生きる。
 */
export function clearModelResetMarkers(): void {
  for (const el of document.querySelectorAll(`[${MODEL_RESET_MARKER}]`)) {
    el.removeAttribute(MODEL_RESET_MARKER);
  }
}
