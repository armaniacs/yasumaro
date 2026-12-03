// src/utils/dailyNotePathBuilder.ts

import { formatLocalDate } from './localDate.js';

/**
 * URLのパス部分で特別な意味を持つメタ文字をエンコードする
 * フォルダ名に # や ? が含まれるとURLのパス解析が壊れるため
 * （すでにエンコード済みの %xx シーケンスは維持する）
 * @param {string} component - エンコード対象のパス
 * @returns {string} エンコードされたパス
 */
function encodeUrlMetacharacters(component: string): string {
    return component
        .replace(/#/gu, '%23')
        .replace(/\?/gu, '%3F');
}

/**
 * percent デコードを適用する上限回数。
 * `%252e%252e`（二重エンコードされた `..`）の検出には 2 回必要で、さらに
 * 1 段深い入れ子までを扱う。上限を超えて入れ子にされた値はリテラルのまま
 * 残るが、URL シンク (ENDPOINTS.dailyNote) はデコードしないため、
 * ファイルシステム上でドットセグメントへ崩れることもない。
 */
const MAX_DECODE_PASSES = 3;

/**
 * 生の値から始め、decodeURIComponent の結果が変化しなくなるまで
 * （上限 MAX_DECODE_PASSES 回）デコードした各フォームを返す。
 * 不正なシーケンス (URIError) は握りつぶし、それまでのフォームで判定する。
 * モジュール内共有ヘルパー (ファイル名述語 getUnsafeFilenameReason からも
 * デコード後フォームのセパレータ検査に使用する)。
 */
export function decodedForms(component: string): string[] {
    const forms: string[] = [component];
    let current = component;
    for (let i = 0; i < MAX_DECODE_PASSES; i += 1) {
        let next: string;
        try {
            next = decodeURIComponent(current);
        } catch {
            break; // 不正なエンコード: 生フォームまでの判定で十分
        }
        if (next === current) break;
        forms.push(next);
        current = next;
    }
    return forms;
}

/**
 * 1 つのフォームに対する危険判定。危険の理由
 * （sanitizePathComponent が throw するメッセージの後半と同一文字列）を返し、
 * 安全なら null を返す。
 */
function findDangerInForm(form: string): string | null {
    // Bare dot segments (`.` / `..`) must be rejected as exact components:
    // the URL sink (ENDPOINTS.dailyNote in obsidianClient.ts) normalizes
    // dot-segments, so `..` alone escapes /vault/ even though the
    // separator-anchored forms below are already blocked (VULN-001).
    if (form.trim() === '.' || form.trim() === '..') {
        return 'dot segment detected';
    }

    // 親ディレクトリ参照（../, ./, ..\）をブロック
    if (/\.\.?\//u.test(form) || /\.\.[\\/]/u.test(form)) {
        return 'path traversal detected';
    }

    // プロトコルスキーム注入（https://, file://, ftp:// など）をブロック
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/u.test(form)) {
        return 'protocol scheme detected';
    }

    // 絶対パス（/ または \ で始まる）をブロック
    if (form.startsWith('/') || form.startsWith('\\')) {
        return 'absolute path detected';
    }

    // セグメント単位のドットセグメント検査: 末尾の `..`（`a/..`）や、
    // percent デコード後に生じた `..` セグメントも同一の述語で拒否する。
    // 空セグメント（`a//b`、末尾スラッシュ）とセグメント内部のドット
    // （`.hidden`、`my..dir`）は拒否しない。
    const segments = form.split(/[/\\]/u);
    if (segments.some((s) => s.trim() === '.' || s.trim() === '..')) {
        return 'path traversal detected';
    }

    return null;
}

/**
 * パス成分の危険判定。実行時サニタイザ (sanitizePathComponent) と
 * 保存時バリデーション (fieldDescriptor.ts の dailyPath 行) の共通 SSOT。
 * 生フォームに加え、percent デコード後フォーム（上限 MAX_DECODE_PASSES 回、
 * 変化がなくなるまで）にも同一の検査を適用するため、`%2e%2e/%2f` のような
 * エンコード済みトラバーサルも検出する (PBI 2026-12-03-01)。
 * @param {string} component - 検査対象のパス
 * @returns {string | null} 危険の理由。安全な場合は null
 */
export function getUnsafePathReason(component: string): string | null {
    if (!component || typeof component !== 'string') {
        return null;
    }
    for (const form of decodedForms(component)) {
        const reason = findDangerInForm(form);
        if (reason !== null) {
            return reason;
        }
    }
    return null;
}

/**
 * ファイル名テンプレート (obsidian_daily_filename) の危険判定。
 * getUnsafePathReason と同一の検査に、ファイル名欄固有の 1 セグメント制約
 * (`/` と `\` の禁止) を加えたもの。保存時バリデーション
 * (fieldDescriptor.ts の dailyFilename 行) と解決関数
 * (resolveDailyNoteFilename) の共通 SSOT。
 * 空 (trim 後) は未設定 = 既定ファイル名として有効。
 * @param {string} template - 検査対象のファイル名テンプレート
 * @returns {string | null} 危険の理由。安全な場合は null
 */
export function getUnsafeFilenameReason(template: string): string | null {
    const trimmed = typeof template === 'string' ? template.trim() : '';
    if (!trimmed) {
        return null; // 未設定は既定ファイル名 (YYYY-MM-DD.md) で有効
    }
    // 1 セグメント制約を raw + デコード後フォームのすべてに適用する
    // (decodedForms は生フォームから始まる)。`%2f` / `%5c` 系は生フォームに
    // スラッシュが現れないため、raw だけのチェックでは素通しになる。パス述語へ
    // 委譲する前に判定することで、理由文字列も正確になる (`%2f` 単体はデコード
    // 後に `/` となりパス述語では「絶対パス」だが、ファイル名欄での違反の本質は
    // セパレータ)。
    for (const form of decodedForms(trimmed)) {
        if (form.includes('/') || form.includes('\\')) {
            return 'filename path separator detected';
        }
    }
    return getUnsafePathReason(trimmed);
}

/**
 * ファイル名テンプレートを解決し、拡張子 .md 付きの実ファイル名を返す
 * (PBI 2026-12-03-02)。拡張子の付与知識はこの関数 1 箇所のみに置く:
 * 呼び出し側 (obsidianClient) は .md を付け直さない。
 * - 空 (trim 後) は従来どおり `YYYY-MM-DD.md`
 * - トークン置換 (YYYY / MM / DD) は buildDailyNotePath を再利用
 * - 末尾が `.md` (大小文字無視) ならそのまま、無ければ付与 (二重付与なし)
 * @param {string} template - ユーザー入力のファイル名テンプレート
 * @param {Date} date - 日付（デフォルトは本日）
 * @returns {string} 解決済みファイル名
 * @throws {Error} 無効なテンプレート (セパレータ、トラバーサル等) 検出時
 */
export function resolveDailyNoteFilename(template: string, date: Date = new Date()): string {
    const trimmed = typeof template === 'string' ? template.trim() : '';
    if (!trimmed) {
        return `${buildDailyNotePath('', date)}.md`;
    }

    const reason = getUnsafeFilenameReason(trimmed);
    if (reason !== null) {
        throw new Error(`Invalid filename template: ${reason}`);
    }

    const substituted = buildDailyNotePath(trimmed, date);
    return /\.md$/iu.test(substituted) ? substituted : `${substituted}.md`;
}

/**
 * フォルダ (buildDailyNotePath の解決結果) とファイル名
 * (resolveDailyNoteFilename の解決結果) から vault 上の note path を合成する。
 * 合成知識 (`空フォルダならファイル名単独、それ以外は / 結合`) の SSOT:
 * 記録時 (obsidianClient.appendToDailyNote) とプレビュー
 * (dailyNoteFields.renderPreview) の両方がこれを使う。
 * @param {string} folder - buildDailyNotePath の解決結果 (空文字ならフォルダなし)
 * @param {string} filename - resolveDailyNoteFilename の解決結果
 * @returns {string} vault 上の note path
 */
export function composeDailyNotePath(folder: string, filename: string): string {
    return folder ? `${folder}/${filename}` : filename;
}

/**
 * パスセグメントをサニタイズ（パストラバーサル攻撃対策 + URLメタ文字エンコード）
 * 問題点2対応: URLパスサニタイズ
 * @param {string} component - サニタイズ対象のパスセグメント
 * @returns {string} サニタイズされたパスセグメント
 * @throws {Error} 無効なパス検出時にエラー
 */
export function sanitizePathComponent(component: string): string {
    if (!component || typeof component !== 'string') {
        return component;
    }

    const reason = getUnsafePathReason(component);
    if (reason !== null) {
        throw new Error(`Invalid path component: ${reason}`);
    }

    return encodeUrlMetacharacters(component);
}

/**
 * 日次ノートのパスを構築
 * @param {string} pathRaw - ユーザー入力のパス（プレースホルダーを含む）
 * @param {Date} date - 日付（デフォルトは本日）
 * @returns {string} 構築されたパス
 * @throws {Error} 無効なパス入力時
 */
export function buildDailyNotePath(pathRaw: string, date: Date = new Date()): string {
    // WHY slice from the end of the SSOT's YYYY-MM-DD rather than splitting on
    // '-': the formatted string is already the only date format, and slicing
    // backwards stays correct for the (unreachable) negative and 5+ digit years
    // the numeric Date constructor allows. The year keeps whatever width
    // formatLocalDateString emitted, which is the raw getFullYear() — this
    // string lands inside user-configured vault paths, so padding the year
    // would silently relocate existing notes. Widening the year is a separate
    // decision, not a drive-by change.
    const formatted = formatLocalDate(date);
    const day = formatted.slice(-2);
    const month = formatted.slice(-5, -3);
    const year = formatted.slice(0, -6);

    if (!pathRaw) return `${year}-${month}-${day}`;

    // パス入力のサニタイズ（パストラバーサル検出 + URLメタ文字エンコード）
    const sanitized = sanitizePathComponent(pathRaw);

    const today = `${year}-${month}-${day}`;

    return sanitized
        .replace(/YYYY/gu, year)
        .replace(/MM/gu, month)
        .replace(/DD/gu, day)
        .replace(/YYYY-MM-DD/gu, today);
}