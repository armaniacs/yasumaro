/**
 * dailyNoteFields.ts
 * デイリーノート保存先 2 欄 (フォルダ + ファイル名テンプレート) の入力支援。
 *
 * - ライブプレビュー: 2 欄の現在値を本日日付で解決した実パスを表示する。
 *   解決ロジックは dailyNotePathBuilder.ts の SSOT (buildDailyNotePath /
 *   resolveDailyNoteFilename) を再利用し、このモジュールは置換・判定を
 *   実装しない。描画は textContent のみ (innerHTML は使わない)。
 * - プリセットチップ: フォーム値の設定のみを行う入力支援。保存は既存の
 *   保存経路 (handleSaveOnly) が担うため、ここでは storage に触れない。
 *
 * PBI 2026-12-03-02。
 */

import { buildDailyNotePath, composeDailyNotePath, resolveDailyNoteFilename } from '../../utils/dailyNotePathBuilder.js';
import { getMessage } from '../../utils/i18n.js';

const FOLDER_INPUT_ID = 'dailyPath';
const FILENAME_INPUT_ID = 'dailyFilename';
const PREVIEW_ID = 'dailyNotePreview';

/**
 * プリセット定義。フォルダ欄 + ファイル名欄の 2 値をまとめて設定する。
 * 値は issue #226 の例と既定構成から選定。
 */
const DAILY_PRESETS: Readonly<Record<string, { readonly folder: string; readonly filename: string }>> = {
    standard: { folder: '092.Daily', filename: '' },
    monthly: { folder: 'raw/YYYY-MM', filename: '' },
    dated: { folder: 'Journal/YYYY/MM/DD', filename: 'YYYY-MM-DD-Yasumaro' },
};

/**
 * プレビューを描画する。無効値 (トラバーサル等) のときは詳細を各欄の
 * エラー表示 (fieldDescriptor 経由の blur/保存時バリデーション) に譲り、
 * プレビューは静かに空へ戻す。
 */
function renderPreview(previewEl: HTMLElement | null, folderValue: string, filenameValue: string): void {
    if (!previewEl) return;
    const prefix = getMessage('dailyNotePreviewPrefix');
    try {
        // 空フォルダ欄も buildDailyNotePath に渡す (空入力は日付を返すという
        // 凍結済みセマンティクスのため、記録時は 2026-02-04/2026-02-04.md の
        // ようになる)。プレビューは記録時の実パスを正確に映す。
        // folder / filename は同一の Date インスタンスで解決 (レビュー指摘 1)。
        const now = new Date();
        const folder = buildDailyNotePath(folderValue, now);
        const filename = resolveDailyNoteFilename(filenameValue, now);
        previewEl.textContent = `${prefix}${composeDailyNotePath(folder, filename)}`;
    } catch {
        previewEl.textContent = '';
    }
}

/**
 * 2 欄の入力イベントとプリセットチップを配線し、初回プレビューを描画する。
 * パネル mount 時に 1 回だけ呼ぶことを想定。
 */
export function wireDailyNoteFields(container: ParentNode): void {
    const folderInput = container.querySelector<HTMLInputElement>(`#${FOLDER_INPUT_ID}`);
    const filenameInput = container.querySelector<HTMLInputElement>(`#${FILENAME_INPUT_ID}`);
    const previewEl = container.querySelector<HTMLElement>(`#${PREVIEW_ID}`);

    const update = (): void => renderPreview(previewEl, folderInput?.value ?? '', filenameInput?.value ?? '');

    folderInput?.addEventListener('input', update);
    filenameInput?.addEventListener('input', update);

    for (const chip of container.querySelectorAll<HTMLButtonElement>('[data-daily-preset]')) {
        chip.addEventListener('click', () => {
            const preset = DAILY_PRESETS[chip.dataset.dailyPreset ?? ''];
            if (!preset) return;
            if (folderInput) folderInput.value = preset.folder;
            if (filenameInput) filenameInput.value = preset.filename;
            update();
        });
    }

    update();
}

/**
 * 設定の再読込 (import/restore 完了、refresh) 後のプレビュー追従。
 * パネルの reload 経路から呼ぶ。入力要素がまだ無い (パネル未 mount) なら
 * 何もしない。
 */
export function refreshDailyNotePreview(): void {
    const folderInput = document.getElementById(FOLDER_INPUT_ID) as HTMLInputElement | null;
    if (!folderInput) return;
    const filenameInput = document.getElementById(FILENAME_INPUT_ID) as HTMLInputElement | null;
    const previewEl = document.getElementById(PREVIEW_ID) as HTMLElement | null;
    renderPreview(previewEl, folderInput.value, filenameInput?.value ?? '');
}
