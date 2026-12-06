/**
 * pathSanitizer.ts
 * URLパスのセキュリティサニタイズ関数
 * 問題点2: URLパスサニタイズ不足の修正
 */

/**
 * 許可された文字とパターン
 */
const PATH_SANITIZATION_CONFIG = {
  // 許可される文字（バイト範囲）
  allowedChars: /^[a-zA-Z0-9_\-\x20\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF]+$/,
  // 許可されるフォルダ区切り文字（スラッシュのみ）
  allowedSeparator: '/',
  // 最大パス長
  maxPathLength: 500,
  // 最大セグメント数
  maxSegments: 10,
};

/**
 * パストラバーサル攻撃パターン
 */
const PATH_TRAVERSAL_PATTERNS = [
  /\.\./g,        // 親ディレクトリ参照
  /\.(?!md$)/g,   // ドット（.md拡張子を除く）
  /~\//g,         // ホームディレクトリ
  /\\+/g,         // バックスラッシュ（Windowsパス区切り）
];

/**
 * プロトコルスキームパターン
 */
const PROTOCOL_SCHEME_PATTERNS = [
  /https?:\/\//i,
  /ftp:\/\//i,
  /file:\/\/\/?/i,
  /data:\//i,
  /javascript:/i,
  /vbscript:/i,
];

/**
 * 危険な特殊文字パターン
 */
const DANGEROUS_CHAR_PATTERNS = [
  /\0/,           // ヌルバイト
  /[\x00-\x1F]/,  // 制御文字（改行等）
  /\r/g,          // キャリッジリターン
  /\n/g,          // 改行
];

/**
 * パスセグメントをサニタイズする
 * @param {string} pathSegment - サニタイズ対象のパス
 * @returns {string} サニタイズされた安全なパス
 * @throws {Error} サニタイズできない危険な入力の場合
 */
export function sanitizePathSegment(pathSegment: string): string {
  if (!pathSegment || typeof pathSegment !== 'string') {
    return '';
  }

  // 1. パス長制限
  if (pathSegment.length > PATH_SANITIZATION_CONFIG.maxPathLength) {
    throw new Error('Path length exceeds maximum limit');
  }

  // 2. パストラバーサル攻撃の検出とブロック
  for (const pattern of PATH_TRAVERSAL_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(pathSegment)) {
      throw new Error('Path traversal attempt detected');
    }
  }

  // 3. プロトコルスキーム注入の検出とブロック
  for (const pattern of PROTOCOL_SCHEME_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(pathSegment)) {
      throw new Error('Protocol scheme injection detected');
    }
  }

  // 4. 危険な特殊文字の検出と削除
  for (const pattern of DANGEROUS_CHAR_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(pathSegment)) {
      throw new Error('Dangerous character detected in path');
    }
  }

  // 5. ルートパスで始まる場合の処理
  let sanitized = pathSegment;
  if (sanitized.startsWith('/')) {
    sanitized = sanitized.substring(1);
  }

  // 6. 空になった場合は空文字を返す
  if (sanitized.trim() === '') {
    return '';
  }

  // 7. セグメント数の制限
  const segments = sanitized.split('/');
  if (segments.length > PATH_SANITIZATION_CONFIG.maxSegments) {
    throw new Error('Too many path segments');
  }

  // 8. 各セグメントを検証
  for (const segment of segments) {
    // 空セグメントをスキップ
    if (segment === '') continue;

    // セグメントが許可された文字のみで構成されているか確認
    // （スラッシュは区切り文字として別途許可）
    for (const char of segment) {
      const _charCode = char.charCodeAt(0);
      const isAlphanumeric = /[a-zA-Z0-9_\-]/.test(char);
      const isSpace = char === ' ';
      const isJapanese = /[\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF]/.test(char);
      const isPunctuation = /[,\.\(\)\[\]\{\}\+\-\*\?!]/.test(char);

      if (!isAlphanumeric && !isSpace && !isJapanese && !isPunctuation) {
        throw new Error(`Invalid character '${char}' in path segment`);
      }
    }
  }

  return sanitized;
}

/**
 * ユーザー設定の書き出し先フォルダをダウンロード filename 用に解決する。
 * PBI 27 の choke point: `sanitizePathSegment` は危険入力で throw するため、
 * 呼び出し側 4 箇所すべてが try/catch を書く代わりにここでフォールバックへ
 * 倒す。空文字化した場合もフォールバックを返す。
 * @param raw - ユーザー設定の書き出し先（自由文字列）
 * @param fallback - sanitize 失敗時の代替フォルダ（既定 'Yasumaro'）
 * @returns 安全なフォルダ名（`..`・絶対パス・制御文字を含まない）
 */
export function resolveSafeExportDir(raw: string, fallback = 'Yasumaro'): string {
  try {
    if (!raw || typeof raw !== 'string' || raw.trim() === '') {
      return fallback;
    }
    const sanitized = sanitizePathSegment(raw.trim());
    return sanitized === '' ? fallback : sanitized;
  } catch {
    return fallback;
  }
}

/**
 * ユーザー設定の書き出し先フォルダを保存してよいか判定する述語
 * (PBI 2026-12-04-01)。resolveSafeExportDir と同一の sanitizePathSegment を
 * 用いる実行時フォールバックと同一 SSOT:
 * - trim 後空なら true (既定フォルダ選択として有効)
 * - sanitizePathSegment が throw せず結果が非空なら true
 * - それ以外 (throw / 空文字化 = 実行時の無音フォールバック) は false
 *
 * 注意: `resolveSafeExportDir(raw) === raw.trim()` との一致比較では判定しない。
 * 既定フォルダ名と同一文字列の入力はフォールバック結果と区別できず、偽の証明に
 * なるため sanitizePathSegment の throw / 空判定を直接使う。先頭 `/` は
 * sanitizePathSegment が黙って剥がすため許容する (`/foo` は従来どおり `foo` と
 * して書き出される)。`v1.2` / `Notes.old` のようなドット含みの値は本述語の導入
 * により保存拒否になる (意図的な仕様変更。これらは以前から書き出し時には既定
 * フォルダへ無音フォールバックしていた)。
 * @param raw - 保存しようとしている書き出し先フォルダの自由文字列
 * @returns 実行時に無音フォールバックせず、その値のまま書き出せるなら true
 */
export function isSafeExportDir(raw: string): boolean {
  if (!raw || typeof raw !== 'string' || raw.trim() === '') {
    return true; // 未設定は既定フォルダ選択
  }
  try {
    return sanitizePathSegment(raw.trim()) !== '';
  } catch {
    return false;
  }
}
