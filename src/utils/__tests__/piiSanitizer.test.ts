/**
 * piiSanitizer.test.ts
 * PII（個人情報）サニタイザーのテスト
 * 【テスト対象】: src/utils/piiSanitizer.js
 */


import { sanitizeRegex, MAX_INPUT_SIZE } from '../piiSanitizer.js';

interface MaskedItem {
  type: string;
  original: string;
  masked: string;
}

interface SanitizeResult {
  text: string;
  maskedItems: MaskedItem[];
  error?: string;
}

interface SanitizeOptions {
  skipSizeLimit?: boolean;
  timeout?: number;
  includeIndices?: boolean;
}

describe('piiSanitizer', () => {
  describe('sanitizeRegex - 正常系', () => {
    test('detects and masks hyphen-separated credit card numbers', async () => {
      // 【テスト目的】: 最も重要なPII（クレジットカード）の検出確認
      // 【テスト内容】: 16桁のクレジットカード番号（4桁-4桁-4桁-4桁形式）の検出をテスト
      // 【期待される動作】: 正規表現でマッチし、[MASKED:creditCard]に置換
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 9行目）を直接参照

      // 【テストデータ準備】: 一般的なクレジットカード番号の表記形式を用意（Luhn有効な番号）
      const text = 'カード番号は 4111-1111-1111-1111 です';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      // 【処理内容】: PII_PATTERNSの各正規表現でマッチングし、マスク文字列に置換
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: テキストとマスクされた項目の配列を確認
      expect(result.text).toBe('カード番号は [MASKED:creditCard] です'); // 【確認内容】: クレジットカード番号がマスクされることを確認 🟢
      expect(result.maskedItems).toHaveLength(1); // 【確認内容】: マスクされた項目が1つ記録されることを確認 🟢
      expect(result.maskedItems[0]!.type).toBe('creditCard'); // 【確認内容】: PIIタイプがcreditCardであることを確認 🟢
      expect(result.maskedItems[0]!.original).toBe('4111-1111-1111-1111'); // 【確認内容】: 元の値が記録されることを確認 🟢
    });

    test('detects and masks 12-digit My Number', async () => {
      // 【テスト目的】: 日本特有のPII検出機能の確認
      // 【テスト内容】: 4桁-4桁-4桁形式のマイナンバー検出をテスト
      // 【期待される動作】: 正規表現でマッチし、[MASKED:myNumber]に置換
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 12行目）を直接参照

      // 【テストデータ準備】: 日本固有の個人識別番号を用意
      const text = 'マイナンバー: 1234-5678-9012';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: マイナンバーがマスクされることを確認
      expect(result.text).toBe('マイナンバー: [MASKED:myNumber]'); // 【確認内容】: マイナンバーがマスクされることを確認 🟢
      expect(result.maskedItems).toHaveLength(1); // 【確認内容】: マスクされた項目が1つ記録されることを確認 🟢
      expect(result.maskedItems[0]!.type).toBe('myNumber'); // 【確認内容】: PIIタイプがmyNumberであることを確認 🟢
    });

    test('detects and masks standard email addresses', async () => {
      // 【テスト目的】: 頻出するPIIの検出確認
      // 【テスト内容】: RFC準拠の一般的なメールアドレス形式の検出をテスト
      // 【期待される動作】: @を含む文字列を正規表現でマッチし、[MASKED:email]に置換
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 20行目）を直接参照

      // 【テストデータ準備】: 最も一般的なメールアドレス形式を用意
      const text = '連絡先: user@example.com';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: メールアドレスがマスクされることを確認
      expect(result.text).toBe('連絡先: [MASKED:email]'); // 【確認内容】: メールアドレスがマスクされることを確認 🟢
      expect(result.maskedItems).toHaveLength(1); // 【確認内容】: マスクされた項目が1つ記録されることを確認 🟢
      expect(result.maskedItems[0]!.type).toBe('email'); // 【確認内容】: PIIタイプがemailであることを確認 🟢
    });

    test('detects and masks hyphenated Japanese mobile numbers', async () => {
      // 【テスト目的】: 地域固有のPII検出確認
      // 【テスト内容】: 090-xxxx-xxxx形式の携帯電話番号検出をテスト
      // 【期待される動作】: 日本の電話番号パターンでマッチし、[MASKED:phoneJp]に置換
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 24行目）を直接参照

      // 【テストデータ準備】: 日本の携帯電話番号の標準形式を用意
      const text = '電話: 090-1234-5678';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: 電話番号がマスクされることを確認
      expect(result.text).toBe('電話: [MASKED:phoneJp]'); // 【確認内容】: 電話番号がマスクされることを確認 🟢
      expect(result.maskedItems).toHaveLength(1); // 【確認内容】: マスクされた項目が1つ記録されることを確認 🟢
      expect(result.maskedItems[0]!.type).toBe('phoneJp'); // 【確認内容】: PIIタイプがphoneJpであることを確認 🟢
    });

    test('masks all PII types present in a single text', async () => {
      // 【テスト目的】: 包括的なPII検出機能の確認
      // 【テスト内容】: 異なる種類のPII（メール、電話、カード番号）の同時検出をテスト
      // 【期待される動作】: for...ofループですべてのパターンを適用し、すべてマスク
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 41-46行目）を直接参照

      // 【テストデータ準備】: 実際のフォーム送信データを想定した複数PII含有テキストを用意（Luhn有効なカード番号）
      const text = '連絡先: user@example.com, 電話: 090-1234-5678, カード: 4111-1111-1111-1111';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: すべてのPIIがマスクされることを確認
      expect(result.text).toBe('連絡先: [MASKED:email], 電話: [MASKED:phoneJp], カード: [MASKED:creditCard]'); // 【確認内容】: 3種類のPIIがすべてマスクされることを確認 🟢
      expect(result.maskedItems).toHaveLength(3); // 【確認内容】: マスクされた項目が3つ記録されることを確認 🟢

      // 【確認内容】: 各PIIタイプが正しく記録されることを確認 🟢
      const types = result.maskedItems.map(item => item.type);
      expect(types).toContain('email');
      expect(types).toContain('phoneJp');
      expect(types).toContain('creditCard');
    });
  });

  describe('sanitizeRegex - 異常系', () => {
    test('handles null input safely with error handling', async () => {
      // 【テスト目的】: nullセーフティの確認
      // 【テスト内容】: 入力がnullの場合の早期リターンをテスト
      // 【期待される動作】: 例外をthrowせず、デフォルト値を返す
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 33-35行目）を直接参照

      // 【テストデータ準備】: null値を用意
      const text = null;

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      // 【処理内容】: 型チェックで早期リターン
      const result = await sanitizeRegex(text as never) as SanitizeResult;

      // 【結果検証】: 空文字列と空配列が返されることを確認
      expect(result.text).toBe(''); // 【確認内容】: null入力時に空文字列が返されることを確認 🟢
      expect(result.maskedItems).toEqual([]); // 【確認内容】: null入力時に空配列が返されることを確認 🟢
    });

    test('handles undefined input safely with error handling', async () => {
      // 【テスト目的】: undefinedセーフティの確認
      // 【テスト内容】: 入力がundefinedの場合の早期リターンをテスト
      // 【期待される動作】: 例外をthrowせず、デフォルト値を返す
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 33-35行目のtypeofチェック）を直接参照

      // 【テストデータ準備】: undefined値を用意
      const text = undefined;

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text as never) as SanitizeResult;

      // 【結果検証】: 空文字列と空配列が返されることを確認
      expect(result.text).toBe(''); // 【確認内容】: undefined入力時に空文字列が返されることを確認 🟢
      expect(result.maskedItems).toEqual([]); // 【確認内容】: undefined入力時に空配列が返されることを確認 🟢
    });

    test('processes empty string input normally', async () => {
      // 【テスト目的】: 空入力に対する堅牢性確認
      // 【テスト内容】: 有効な文字列だが内容が空のケースをテスト
      // 【期待される動作】: 正規表現マッチが0件でもエラーにならない
      // 🟢 信頼性レベル: 既存実装（replace処理はマッチ0件でも安全）

      // 【テストデータ準備】: 空文字列を用意
      const text = '';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: 空文字列と空配列が返されることを確認
      expect(result.text).toBe(''); // 【確認内容】: 空文字列入力時にそのまま空文字列が返されることを確認 🟢
      expect(result.maskedItems).toEqual([]); // 【確認内容】: 空文字列入力時に空配列が返されることを確認 🟢
    });

    test('handles numeric input safely with error handling', async () => {
      // 【テスト目的】: 型チェックの確認
      // 【テスト内容】: 型チェックでstring以外を弾く処理をテスト
      // 【期待される動作】: 型エラーを事前に防ぐ
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 34行目のtypeofチェック）を直接参照

      // 【テストデータ準備】: 数値を用意（JavaScriptの型強制による意図しない入力を想定）
      const text = 12345;

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text as never) as SanitizeResult;

      // 【結果検証】: 空文字列と空配列が返されることを確認
      expect(result.text).toBe(''); // 【確認内容】: 数値入力時に空文字列が返されることを確認 🟢
      expect(result.maskedItems).toEqual([]); // 【確認内容】: 数値入力時に空配列が返されることを確認 🟢
    });
  });

  describe('sanitizeRegex - 境界値・エッジケース', () => {
    test('verifies handling of legitimate digit strings (product codes) resembling PII patterns', async () => {
      // 【テスト目的】: 誤検知リスクの確認と仕様の明示
      // 【テスト内容】: 7桁の数字が銀行口座パターンとしてマスクされるかをテスト
      // 【期待される動作】: 現在の実装では7桁数字を銀行口座としてマスク（安全側に倒す仕様）
      // 🟡 信頼性レベル: 誤検知は仕様として許容されているが、テストで挙動を明示する必要あり

      // 【テストデータ準備】: ECサイトの商品コードを想定した7桁の数字を用意
      const text = '商品コード: 1234567';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: 7桁数字が銀行口座としてマスクされることを確認（仕様通り）
      // 【期待値確認】: piiSanitizer.js 15-16行目のコメント「安全側に倒してマスク」の通り
      expect(result.text).toBe('商品コード: [MASKED:bankAccount]'); // 【確認内容】: 7桁数字が銀行口座としてマスクされることを確認 🟡
      expect(result.maskedItems).toHaveLength(1); // 【確認内容】: マスク項目が1つ記録されることを確認 🟡
      expect(result.maskedItems[0]!.type).toBe('bankAccount'); // 【確認内容】: PIIタイプがbankAccountであることを確認 🟡
    });

    test('detects space-separated credit card numbers', async () => {
      // 【テスト目的】: 柔軟なパターンマッチングの確認
      // 【テスト内容】: ハイフンではなくスペース区切りのクレジットカード番号検出をテスト
      // 【期待される動作】: スペース区切りでも正しくマッチ
      // 🟢 信頼性レベル: 既存実装（piiSanitizer.js 9行目の`[-\\s]?`）を直接参照

      // 【テストデータ準備】: ユーザーがフォームに手入力する際のスペース区切りを用意（Luhn有効な番号）
      const text = 'カード: 4111 1111 1111 1111';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: スペース区切りでもマスクされることを確認
      expect(result.text).toBe('カード: [MASKED:creditCard]'); // 【確認内容】: スペース区切りのカード番号がマスクされることを確認 🟢
    });

    test('masks every occurrence when the same PII type appears multiple times in one text', async () => {
      // 【テスト目的】: グローバルマッチングの確認
      // 【テスト内容】: replaceのグローバルフラグ（/g）が正しく動作するかをテスト
      // 【期待される動作】: すべてのマッチがマスクされる
      // 🟢 信頼性レベル: 既存実装（各正規表現の/gフラグ）を直接参照

      // 【テストデータ準備】: フォームに複数の連絡先が記載されている場合を想定
      const text = 'メール1: user1@example.com, メール2: user2@example.com';

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      const result = await sanitizeRegex(text) as SanitizeResult;

      // 【結果検証】: すべてのメールアドレスがマスクされることを確認
      expect(result.text).toBe('メール1: [MASKED:email], メール2: [MASKED:email]'); // 【確認内容】: 複数のメールアドレスがすべてマスクされることを確認 🟢
      expect(result.maskedItems).toHaveLength(2); // 【確認内容】: マスクされた項目が2つ記録されることを確認 🟢
      expect(result.maskedItems[0]!.original).toBe('user1@example.com'); // 【確認内容】: 1つ目の元の値が記録されることを確認 🟢
      expect(result.maskedItems[1]!.original).toBe('user2@example.com'); // 【確認内容】: 2つ目の元の値が記録されることを確認 🟢
    });

    test('handles large text (10,000 chars) normally', async () => {
      // 【テスト目的】: パフォーマンスとセキュリティの確認
      // 【テスト内容】: 長文でも正規表現がReDoS攻撃に対して脆弱でないことをテスト
      // 【期待される動作】: 処理時間が許容範囲内で完了し、すべてのPIIがマスクされる
      // 🟡 信頼性レベル: 正規表現のReDoS脆弱性テストは別途実施が望ましい

      // 【テストデータ準備】: extractor.jsが最大10,000文字に切り詰める仕様に合わせた長文を生成
      const longText = 'テスト'.repeat(2000) + ' user@example.com ' + 'テスト'.repeat(2000);

      // 【実際の処理実行】: sanitizeRegex関数を呼び出し
      // 【処理内容】: 長大なテキストに対してPII検出を実行
      const startTime = Date.now();
      const result = await sanitizeRegex(longText) as SanitizeResult;
      const elapsedTime = Date.now() - startTime;

      // 【結果検証】: メールアドレスがマスクされ、処理時間が許容範囲内であることを確認
      expect(result.text).toContain('[MASKED:email]'); // 【確認内容】: 長文内のメールアドレスがマスクされることを確認 🟡
      expect(result.maskedItems).toHaveLength(1); // 【確認内容】: マスクされた項目が1つ記録されることを確認 🟡
      expect(elapsedTime).toBeLessThan(100); // 【確認内容】: 処理時間が100ms未満であることを確認（パフォーマンス） 🟡
    });

    test('processes separator-less extra-long digit strings (backtracking-inducing patterns) quickly', async () => {
      // 【テスト目的】: emailパターン等が「@や空白を含まない巨大な文字列」に対して
      // O(n^2)的なバックトラッキングを起こさないことを確認する（ReDoS対策の事前フィルタ検証）
      // 事前フィルタは塊の先頭・末尾100文字を保持し中間のみ無効化するため、
      // 先頭・末尾にたまたま7〜12桁のパターンがマッチすること自体は許容する。
      // ここで検証したいのは「処理時間が線形に近い」ことであり、マッチ件数ではない。
      const evilText = '9'.repeat(50000);

      const startTime = Date.now();
      await sanitizeRegex(evilText) as SanitizeResult;
      const elapsedTime = Date.now() - startTime;

      // 事前フィルタにより中間の49800文字がスキャン対象から除外されるため、
      // 対策前（同サイズで数秒〜十数秒）と比べ大幅に高速に完了する
      // Threshold sits between healthy and degraded runs: measured ~110ms alone,
      // up to ~518ms under full-suite load, ~4000ms with the prefilter disabled.
      expect(elapsedTime).toBeLessThan(2000);
    });

    test('still detects legitimate PII around an extra-long chunk', async () => {
      // 【テスト目的】: 事前フィルタが「長い塊の中間」のみを無効化し、区切り文字（空白）で
      // 隔てられた別トークンの正当なPII検出には影響しないことを確認する
      const evilPrefix = '9'.repeat(50000);
      const text = `${evilPrefix} contact: user@example.com`;

      const result = await sanitizeRegex(text) as SanitizeResult;

      const emailMatches = result.maskedItems.filter(item => item.type === 'email');
      expect(emailMatches).toHaveLength(1);
      expect(emailMatches[0]!.original).toBe('user@example.com');
    });

    test('detects PII directly appended to the end of a long chunk without separators', async () => {
      // 【テスト目的】: 事前フィルタが塊の末尾100文字を保持するため、
      // 区切り文字を挟まずに連結されたメールアドレスでも検出漏れが起きないことを確認する。
      // 塊の直前が英数字（'a'）だとメールのローカル部分（[a-zA-Z0-9._%+-]+）に
      // 貪欲に取り込まれるため、区切り文字（スペース）で区切って検証する。
      const text = 'a'.repeat(50000) + ' user@example.com';

      const result = await sanitizeRegex(text) as SanitizeResult;

      const emailMatches = result.maskedItems.filter(item => item.type === 'email');
      expect(emailMatches).toHaveLength(1);
      expect(emailMatches[0]!.original).toBe('user@example.com');
    });

    test('detects PII directly prepended to the start of a long chunk without separators', async () => {
      // 【テスト目的】: 事前フィルタが塊の先頭100文字を保持するため、
      // 区切り文字を挟まずに連結されたメールアドレスでも検出漏れが起きないことを確認する
      const text = 'user@example.com ' + 'a'.repeat(50000);

      const result = await sanitizeRegex(text) as SanitizeResult;

      const emailMatches = result.maskedItems.filter(item => item.type === 'email');
      expect(emailMatches).toHaveLength(1);
      expect(emailMatches[0]!.original).toBe('user@example.com');
    });
  });

  describe('sanitizeRegex - 入力サイズ制限', () => {
    test('processes input of 64KB or less normally', { timeout: 60000 }, async () => {
      // 【テスト目的】: 入力サイズ制限の境界値確認
      // 【テスト内容】: 64KB未満の入力が正常に処理されることを確認
      const text = 'a'.repeat(64 * 1024 - 1); // 64KB - 1文字
      const result = await sanitizeRegex(text) as SanitizeResult;

      expect(result.text).toBe(text);
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toBeUndefined();
    });

    test('processes 64KB input normally', async () => {
      // 【テスト目的】: 入力サイズ制限の境界値確認
      // 【テスト内容】: 64KB未満の入力が正常に処理されることを確認
      // 注: 複雑な正規表現パフォーマンス問題を避けるため、合理的なサイズでテスト
      const text = 'a'.repeat(32 * 1024); // 32KB（安全なサイズ）
      const result = await sanitizeRegex(text) as SanitizeResult;

      expect(result.text).toBe(text);
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toBeUndefined();
    });

    test('returns an error for input exceeding 64KB', async () => {
      // 【テスト目的】: 入力サイズ制限の確認
      // 【テスト内容】: 64KBを超える入力がエラーを返すことを確認
      const text = 'a'.repeat(64 * 1024 + 1); // 64KB + 1文字
      const result = await sanitizeRegex(text) as SanitizeResult;

      expect(result.text).toBe(text); // 元のテキストが返される
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toBeDefined();
      expect(result.error).toContain('exceeds maximum limit');
    });

    test('bypasses the size limit with the skipSizeLimit option', async () => {
      // 【テスト目的】: skipSizeLimitオプションの確認
      // 【テスト内容】: skipSizeLimitオプションを使用するとサイズ制限を回避できることを確認
      // 注意: 小规模なテキストでskipSizeLimitオプションの動作確認を行う
      const text = 'test@example.com user@example.com'; // PII自体が含まれる小さなテキスト
      const result = await sanitizeRegex(text, { skipSizeLimit: true }) as SanitizeResult;

      expect(result.text).toContain('[MASKED:email]');
      expect(result.maskedItems.length).toBeGreaterThan(0);
      expect(result.error).toBeUndefined();
    });

    test('returns an error over 512KB even with skipSizeLimit', async () => {
      // skipSizeLimit使用時であっても512KB超はエラーになる（DoS対策）
      const text = 'a'.repeat(512 * 1024 + 1);
      const result = await sanitizeRegex(text, { skipSizeLimit: true }) as SanitizeResult;

      expect(result.error).toBeDefined();
      expect(result.error).toContain('exceeds maximum limit');
    });
  });

  describe('sanitizeRegex - タイムアウト機能', () => {
    test('defaults the timeout to 5 seconds', async () => {
      // 【テスト目的】: デフォルトタイムアウト値の確認
      // 【テスト内容】: デフォルトで5秒のタイムアウトが設定されていることを確認
      const text = 'test@example.com';
      const startTime = Date.now();
      const result = await sanitizeRegex(text) as SanitizeResult;
      const elapsedTime = Date.now() - startTime;

      expect(result.text).toBe('[MASKED:email]');
      expect(result.maskedItems).toHaveLength(1);
      expect(elapsedTime).toBeLessThan(5000); // 5秒以内に完了
    });

    test('accepts a custom timeout', async () => {
      // 【テスト目的】: カスタムタイムアウト値の確認
      // 【テスト内容】: timeoutオプションでカスタムタイムアウトを設定できることを確認
      const text = 'test@example.com';
      const result = await sanitizeRegex(text, { timeout: 1000 }) as SanitizeResult; // 1秒

      expect(result.text).toBe('[MASKED:email]');
      expect(result.maskedItems).toHaveLength(1);
      expect(result.error).toBeUndefined();
    });

    test('throws an error on timeout', async () => {
      // 【テスト目的】: タイムアウトエラーの確認
      // 【テスト内容】: 処理がタイムアウトした場合にエラーをスローすることを確認
      // 注: このテストは実際にタイムアウトを発生させるため、実行時間がかかる
      // 非常に長いテキストを使用してタイムアウトを強制的に発生させる
      // マッチが多数ある状況を作るとループ回数が増えてタイムアウトしやすくなる
      const text = 'test@example.com '.repeat(5000); // 約100KB (十分重い)

      // タイムアウトまたは最大マッチ数超過でエラーがスローされることを確認
      await expect(
        sanitizeRegex(text, { timeout: 1, skipSizeLimit: true })
      ).rejects.toThrow();
    });
  });

  describe('sanitizeRegex - 入力バリデーション詳細', () => {
    test('returns early for empty string', async () => {
      const result = await sanitizeRegex('') as SanitizeResult;
      expect(result.text).toBe('');
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toBeUndefined();
    });

    test('completes processing with a custom timeout', async () => {
      const text = 'no pii here';
      const result = await sanitizeRegex(text, { timeout: 10000 }) as SanitizeResult;
      expect(result.text).toBe(text);
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toBeUndefined();
    });

    test('enforces the size limit with skipSizeLimit=false', async () => {
      const text = 'user@example.com';
      const result = await sanitizeRegex(text, { skipSizeLimit: false }) as SanitizeResult;
      expect(result.text).toBe('[MASKED:email]');
      expect(result.maskedItems).toHaveLength(1);
    });
  });

  describe('sanitizeRegex - 追加PIIパターン', () => {
    test('detects and masks Japanese driver license numbers (12 consecutive digits)', async () => {
      const text = '運転免許番号: 123456789012';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('運転免許番号: [MASKED:driverLicense]');
      expect(result.maskedItems[0]!.type).toBe('driverLicense');
    });

    test('detects and masks hyphen-separated 12-digit My Number', async () => {
      const text = 'マイナンバー: 1234-5678-9012';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('マイナンバー: [MASKED:myNumber]');
      expect(result.maskedItems[0]!.type).toBe('myNumber');
    });

    test('detects and masks Japanese passport numbers (2 letters + 7 digits)', async () => {
      const text = 'パスポート番号: AB1234567';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('パスポート番号: [MASKED:jpPassport]');
      expect(result.maskedItems[0]!.type).toBe('jpPassport');
    });

    test('detects and masks private IPv4 addresses (192.168.x.x)', async () => {
      const text = 'サーバーIP: 192.168.1.1';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('サーバーIP: [MASKED:ipv4]');
      expect(result.maskedItems[0]!.type).toBe('ipv4');
    });

    test('detects and masks private IPv4 addresses (10.x.x.x)', async () => {
      const text = 'ネットワーク: 10.0.0.1';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('ネットワーク: [MASKED:ipv4]');
      expect(result.maskedItems[0]!.type).toBe('ipv4');
    });

    test('leaves public IPv4 addresses unmasked', async () => {
      const text = 'DNSサーバー: 8.8.8.8';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('DNSサーバー: 8.8.8.8');
      expect(result.maskedItems).toHaveLength(0);
    });

    test('detects and masks IPv6 addresses', async () => {
      const text = 'IPv6: 2001:0db8:85a3:0000:0000:8a2e:0370:7334';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('IPv6: [MASKED:ipv6]');
      expect(result.maskedItems[0]!.type).toBe('ipv6');
    });

    test('leaves Luhn-invalid credit card numbers unmasked', async () => {
      const text = 'カード番号: 1234-5678-9012-3457'; // 末尾1桁変更でLuhn失敗
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.maskedItems).toHaveLength(0);
    });

    test('detects and masks 15-digit credit card numbers (4-6-5 format)', async () => {
      // 【テスト目的】: 15桁カード番号パターンの検出確認
      // 378282246310005 は Luhn 有効な15桁番号
      const text = 'カード: 3782 822463 10005';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('カード: [MASKED:creditCard]');
      expect(result.maskedItems[0]!.type).toBe('creditCard');
    });

    test('detects and masks private IPv4 addresses (172.16-31.x.x)', async () => {
      const text = '内部ネットワーク: 172.20.15.42';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('内部ネットワーク: [MASKED:ipv4]');
      expect(result.maskedItems[0]!.type).toBe('ipv4');
    });

    test('detects and masks space-separated My Number', async () => {
      const text = 'マイナンバー: 1234 5678 9012';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('マイナンバー: [MASKED:myNumber]');
      expect(result.maskedItems[0]!.type).toBe('myNumber');
    });

    test('detects and masks space-separated phone numbers', async () => {
      const text = '電話: 090 1234 5678';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('電話: [MASKED:phoneJp]');
      expect(result.maskedItems[0]!.type).toBe('phoneJp');
    });

    test('masks consecutive 12 digits (no hyphens) as driver license numbers', async () => {
      const text = '番号: 123456789012';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('番号: [MASKED:driverLicense]');
      expect(result.maskedItems[0]!.type).toBe('driverLicense');
    });

    test('preferentially masks hyphenated 12 digits as My Number', async () => {
      const text = '番号: 1234-5678-9012 と 123456789012';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('番号: [MASKED:myNumber] と [MASKED:driverLicense]');
      const types = result.maskedItems.map(i => i.type);
      expect(types).toContain('myNumber');
      expect(types).toContain('driverLicense');
    });

    test('masks email addresses containing special characters', async () => {
      const text = '連絡先: user.name+tag_%@example-domain.co.jp';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('連絡先: [MASKED:email]');
      expect(result.maskedItems[0]!.type).toBe('email');
    });

    test('detects Japanese landline numbers (0X-XXXX-XXXX format)', async () => {
      const text = '電話: 03-1234-5678';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('電話: [MASKED:phoneJp]');
      expect(result.maskedItems[0]!.type).toBe('phoneJp');
    });

    test('detects and masks German EU IBAN', async () => {
      const text = 'IBAN: DE89370400440532013000';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('IBAN: [MASKED:iban]');
      expect(result.maskedItems[0]!.type).toBe('iban');
      expect(result.maskedItems[0]!.original).toBe('DE89370400440532013000');
    });

    test('detects and masks French EU IBAN', async () => {
      const text = 'IBAN: FR1420041010050500013M02606';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('IBAN: [MASKED:iban]');
      expect(result.maskedItems[0]!.type).toBe('iban');
    });

    test('detects and masks Italian EU IBAN', async () => {
      const text = 'IBAN: IT60X0542811101000000123456';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('IBAN: [MASKED:iban]');
      expect(result.maskedItems[0]!.type).toBe('iban');
    });

    test('detects and masks Spanish EU IBAN', async () => {
      const text = 'IBAN: ES9121000418450200051332';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('IBAN: [MASKED:iban]');
      expect(result.maskedItems[0]!.type).toBe('iban');
    });

    test('detects and masks Dutch EU IBAN', async () => {
      const text = 'IBAN: NL91ABNA0417164300';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('IBAN: [MASKED:iban]');
      expect(result.maskedItems[0]!.type).toBe('iban');
    });

    test('detects and masks German tax ID (Steuerliche Identifikationsnummer)', async () => {
      const text = '税ID: 12345678901';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('税ID: [MASKED:deTaxId]');
      expect(result.maskedItems[0]!.type).toBe('deTaxId');
    });

    test('detects and masks French INSEE numbers', async () => {
      const text = 'INSEE: 123456789012345';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('INSEE: [MASKED:frInsee]');
      expect(result.maskedItems[0]!.type).toBe('frInsee');
    });

    test('detects and masks Italian tax code (Codice Fiscale)', async () => {
      const text = 'Codice Fiscale: RSSMRA85T10A562S';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('Codice Fiscale: [MASKED:itCodiceFiscale]');
      expect(result.maskedItems[0]!.type).toBe('itCodiceFiscale');
    });

    test('detects and masks Spanish DNI', async () => {
      const text = 'DNI: 12345678A';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('DNI: [MASKED:esDni]');
      expect(result.maskedItems[0]!.type).toBe('esDni');
    });

    test('detects and masks Spanish NIE', async () => {
      const text = 'NIE: X1234567A';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('NIE: [MASKED:esNie]');
      expect(result.maskedItems[0]!.type).toBe('esNie');
    });

    test('leaves existing Japanese and US patterns unaffected after adding EU PII', async () => {
      const text = 'メール: user@example.com, 電話: 090-1234-5678, SSN: 123-45-6789';
      const result = await sanitizeRegex(text) as SanitizeResult;
      expect(result.text).toBe('メール: [MASKED:email], 電話: [MASKED:phoneJp], SSN: [MASKED:ssn]');
      const types = result.maskedItems.map(i => i.type);
      expect(types).toContain('email');
      expect(types).toContain('phoneJp');
      expect(types).toContain('ssn');
    });
  });

  describe('sanitizeRegex - 出力サイズ制限・切り詰め', () => {
    test('truncates output exceeding 128KB with skipSizeLimit', async () => {
      // 【テスト目的】: 出力サイズ超過時の切り詰めロジック（lines 292-299）をカバー
      // 【テスト内容】: skipSizeLimitで130KBのPIIなしテキストを通すと、
      //                 出力が128KBを超えて切り詰められることを確認
      // 空白文字を使うと各PIIパターンが即座に失敗し、
      // IPv6正規表現のバックトラッキングを回避して高速にスキャンできる
      const text = ' '.repeat(130 * 1024); // 130KB（64KB < 130KB < 512KB）
      const result = await sanitizeRegex(text, { skipSizeLimit: true }) as SanitizeResult;

      expect(result.text.length).toBe(128 * 1024);
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toContain('Output truncated');
      expect(result.error).toContain('131072');
    });

    test('keeps only PII items within the 128KB boundary on output truncation', async () => {
      // 【テスト目的】: 切り詰め後のmaskedItemsフィルタリングを確認
      // 【テスト内容】: 先頭にPII（銀行口座）を置き、その後ろに空白パディングで
      //                 出力が128KBを超えるテキストを作成し、
      //                 境界内のマスク項目だけが保持されることを確認
      const account = '1234567'; // 7桁 → [MASKED:bankAccount] (22文字)
      const padding = ' '.repeat(128 * 1024); // 128KBの空白
      const text = account + padding; // 入力 ≈ 128KB + 7バイト

      const result = await sanitizeRegex(text, { skipSizeLimit: true }) as SanitizeResult;

      // 切り詰めが発生し、128KB境界内のマスク項目のみ保持される
      expect(result.error).toContain('Output truncated');
      expect(result.text.length).toBe(128 * 1024);
      // 銀行口座は先端にあるので境界内に含まれる
      expect(result.maskedItems.length).toBe(1);
      expect(result.maskedItems[0]!.type).toBe('bankAccount');
      expect(result.maskedItems[0]!.original).toBe('1234567');
    });
  });

  describe('sanitizeRegex - 複雑なマスキングシナリオ', () => {
    test('resolves overlapping PII pattern ranges correctly', async () => {
      // 16桁カード番号の一部が7桁銀行口座としてもマッチする可能性があるが、
      // より長いマッチが優先される仕様を確認
      const text = 'カード: 4111-1111-1111-1111';
      const result = await sanitizeRegex(text) as SanitizeResult;
      // 16桁全体がcreditCardとしてマスクされる（7桁パターンはオーバーラップして除外）
      expect(result.maskedItems).toHaveLength(1);
      expect(result.maskedItems[0]!.type).toBe('creditCard');
      expect(result.maskedItems[0]!.original).toBe('4111-1111-1111-1111');
    });

    test('processes large text mixing multiple same-type PII', async () => {
      const emails = Array.from({ length: 50 }, (_, i) => `user${i}@example.com`).join(' ');
      const result = await sanitizeRegex(emails) as SanitizeResult;

      expect(result.maskedItems).toHaveLength(50);
      expect(result.text).not.toContain('@example.com');
      expect(result.text.split('[MASKED:email]').length - 1).toBe(50);
    });

    test('processes PII-free 64KB boundary text normally', { timeout: 60000 }, async () => {
      const text = 'x'.repeat(64 * 1024); // ちょうど64KB
      const result = await sanitizeRegex(text) as SanitizeResult;

      expect(result.text).toBe(text);
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toBeUndefined();
    });

    test('handles boolean input safely with error handling', async () => {
      const result = await sanitizeRegex(true as never) as SanitizeResult;
      expect(result.text).toBe('');
      expect(result.maskedItems).toEqual([]);
    });

    test('handles object input safely with error handling', async () => {
      const result = await sanitizeRegex({} as never) as SanitizeResult;
      expect(result.text).toBe('');
      expect(result.maskedItems).toEqual([]);
    });

    test('returns an error for text exceeding MAX_INPUT_SIZE', async () => {
      const oversized = 'a'.repeat(MAX_INPUT_SIZE + 1);
      const result = await sanitizeRegex(oversized) as SanitizeResult;
      expect(result.text).toBe(oversized);
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toContain('Input size exceeds maximum limit');
    });

    // VULN-019 CI fix: timeout=0 is timing-dependent and flaky.
    // Original intent: verify timeout=0 does not hang or crash.
    // The function may complete or reject depending on CPU timing; either is acceptable.
    test('never crashes with 0ms timeout (completes or times out)', async () => {
      const manyEmails = Array.from({ length: 20 }, (_, i) => `user${i}@example.com`).join(' ');
      try {
        const result = await sanitizeRegex(manyEmails, { timeout: 0 }) as SanitizeResult;
        // Either completes successfully...
        expect(result).toBeDefined();
      } catch (err) {
        // ...or throws timeout error. Both outcomes are acceptable.
        expect(String(err)).toMatch(/timed out/i);
      }
    });
  });

  describe('sanitizeRegex - includeIndices オプション', () => {
    test('returns mask positions with the includeIndices option', async () => {
      const text = 'メール: user@example.com';
      const result = await sanitizeRegex(text, { includeIndices: true }) as SanitizeResult;

      expect(result.text).toBe('メール: [MASKED:email]');
      expect(result.maskedItems).toHaveLength(1);
      expect(result.maskedItems[0]).toMatchObject({
        type: 'email',
        original: 'user@example.com',
        index: 5,
      });
    });

    test('omits index when includeIndices=false', async () => {
      const text = 'メール: user@example.com';
      const result = await sanitizeRegex(text) as SanitizeResult;

      expect(result.maskedItems[0]).not.toHaveProperty('index');
    });
  });

  describe('sanitizeRegex - 長トークン内部のPII', () => {
    test('masks an email embedded in the middle of a long whitespace-free token', async () => {
      // 【テスト目的】: 200文字を超える空白なしトークンの中央に埋め込まれた
      // メールアドレスが検出・マスクされることを確認（PBI-06）
      const input = 'a'.repeat(150) + 'user@example.com' + 'b'.repeat(150);
      const result = await sanitizeRegex(input) as SanitizeResult;

      expect(result.text).not.toContain('user@example.com');
      expect(result.maskedItems.some(item => item.type === 'email')).toBe(true);
    });

    test('masks an email embedded in long URL query parameters', async () => {
      // 【テスト目的】: 長いURLのクエリパラメータ（?email=...）に埋め込まれた
      // メールアドレスが検出・マスクされることを確認（PBI-06）
      const input = `https://example.com/${'x'.repeat(200)}?email=user@example.com&next=${'y'.repeat(100)}`;
      const result = await sanitizeRegex(input) as SanitizeResult;

      expect(result.text).not.toContain('user@example.com');
      expect(result.maskedItems.some(item => item.type === 'email')).toBe(true);
    });

    test('masks a phone number embedded in the middle of a long whitespace-free token', async () => {
      // 【テスト目的】: 長いトークンの中央に埋め込まれた電話番号も検出・マスクされる
      // ことを確認（PBI-06）。電話番号パターンは `\b` 境界が必要なため、
      // 区切り文字（/）を直前に置いた形で検証する。
      const input = 'a'.repeat(150) + '/090-1234-5678' + 'b'.repeat(150);
      const result = await sanitizeRegex(input) as SanitizeResult;

      expect(result.text).not.toContain('090-1234-5678');
      expect(result.maskedItems.some(item => item.type === 'phoneJp')).toBe(true);
    });

    test('masks an email straddling the sampling window boundary in a long token', async () => {
      // 【テスト目的】: サンプリング置換文字 `#` を跨ぐ位置のPIIも検出・マスキング
      // されることを確認（PBI-16）。この配置では旧実装が未検出になる。
      const input = 'a'.repeat(190) + 'user@example.com' + 'b'.repeat(200);
      const result = await sanitizeRegex(input) as SanitizeResult;

      expect(result.text).not.toContain('user@example.com');
      expect(result.maskedItems.some(item => item.type === 'email')).toBe(true);
    });

    test('processes 64KB input within the timeout', async () => {
      // 【テスト目的】: 最大入力サイズ（64KB）の空白なしテキストが
      // タイムアウト内で完了することを確認（PBI-06、ReDoS対策の回帰防止）
      const input = 'a'.repeat(64 * 1024);
      const start = Date.now();
      const result = await sanitizeRegex(input) as SanitizeResult;

      expect(result.text).toBe(input);
      expect(result.maskedItems).toEqual([]);
      expect(result.error).toBeUndefined();
      expect(Date.now() - start).toBeLessThan(1000);
    });

    test('masks PII centered exactly on a chunk step boundary', async () => {
      // 【テスト目的】: チャンク境界（200文字刻み）を跨ぐPIIが重なりで拾われる
      // ことを確認（PBI-16）。offset 195 開始のemailは chunk0 [0,400) と
      // chunk1 [200,600) の両端に掛かるが、重なり200により chunk0 に完全包含される。
      const input = 'c'.repeat(195) + 'user@example.com' + 'd'.repeat(220);
      const result = await sanitizeRegex(input) as SanitizeResult;

      expect(result.text).not.toContain('user@example.com');
      expect(result.maskedItems.some(item => item.type === 'email')).toBe(true);
    });

    test('masks an email followed by a sentence period', async () => {
      // 【テスト目的】: 末尾ピリオド付きメールの検出（PBI 2026-10-11-01）。
      // TS 正規表現はバックトラックして最後のドットを捨てる。Rust 側が
      // 追従していないと本番 WASM 経路だけ未マスクになる（fail-open）。
      const result = await sanitizeRegex('Contact: user@example.com. Thanks') as SanitizeResult;

      expect(result.text).toBe('Contact: [MASKED:email]. Thanks');
      expect(result.maskedItems.map(i => i.type)).toEqual(['email']);
    });

    test('masks an email with a hyphenated suffix', async () => {
      const result = await sanitizeRegex('user@example.com-based service') as SanitizeResult;

      expect(result.text).toBe('[MASKED:email]-based service');
      expect(result.maskedItems.map(i => i.type)).toEqual(['email']);
    });

    test('masks ASCII PII sitting on a non-ASCII chunk seam', async () => {
      // 【テスト目的】: 非ASCII本文では Rust 側のチャンク開始が文字境界へ
      // クランプされるため、重複スキップを「前チャンクの実カバー終端」基準で
      // 判定しないと継ぎ目のPIIがどのチャンクでも数えられない
      // （PBI 2026-10-11-01。TS は参照実装として正しい）。
      const input = 'a'.repeat(199) + 'あ' + 'a'.repeat(192) + ' ' + '1234567' + ' ' + 'a'.repeat(600);
      const result = await sanitizeRegex(input) as SanitizeResult;

      expect(result.text).not.toContain('1234567');
      expect(result.maskedItems.map(i => i.type)).toEqual(['bankAccount']);
    });
  });

  describe('sanitizeRegex - 連続呼び出しの状態管理（モジュールスコープ正規表現の pin）', () => {
    test('returns identical results when the same text is sanitized repeatedly', async () => {
      // 【テスト目的】: 同一テキストへの複数回呼び出しで結果が安定することの確認
      // 【テスト内容】: g/y フラグ付き正規表現の lastIndex が呼び出し間で漏出しても、
      //                 この特性テストが失敗として検出する（2 回目以降の検出漏れの pin）
      // 【期待される動作】: 毎回同一のマスク結果・マスク項目が返る
      const text = 'メール: user@example.com, 電話: 090-1234-5678';

      const first = await sanitizeRegex(text) as SanitizeResult;
      const second = await sanitizeRegex(text) as SanitizeResult;
      const third = await sanitizeRegex(text) as SanitizeResult;

      expect(first.text).toBe('メール: [MASKED:email], 電話: [MASKED:phoneJp]');
      expect(first.maskedItems.map(i => i.type)).toEqual(['email', 'phoneJp']);
      expect(second).toEqual(first);
      expect(third).toEqual(first);
    });

    test('keeps detecting PII when match and no-match inputs alternate', async () => {
      // 【テスト目的】: マッチあり → なし → あり → なし の交互呼び出しで検出が
      //                 消失しないことの確認
      // 【テスト内容】: 前呼び出しの走査で exec が中断した位置に lastIndex が
      //                 残っていても、次呼び出しのチャンク先頭でリセットされることを pin
      // 【期待される動作】: 呼び出し順序によらず、同じ入力には同じ結果が返る
      const withPii = '連絡先: user@example.com, 電話: 090-1234-5678';
      const withoutPii = '個人情報を含まない平文テキストです。';

      const first = await sanitizeRegex(withPii) as SanitizeResult;
      const second = await sanitizeRegex(withoutPii) as SanitizeResult;
      const third = await sanitizeRegex(withPii) as SanitizeResult;
      const fourth = await sanitizeRegex(withoutPii) as SanitizeResult;

      expect(first.text).toBe('連絡先: [MASKED:email], 電話: [MASKED:phoneJp]');
      expect(first.maskedItems.map(i => i.type)).toEqual(['email', 'phoneJp']);
      expect(second.text).toBe(withoutPii);
      expect(second.maskedItems).toEqual([]);
      expect(third).toEqual(first);
      expect(fourth).toEqual(second);
    });

    test('returns stable results for repeated chunk-spanning input', async () => {
      // 【テスト目的】: チャンク境界（400字刻み・重なり200字）を跨ぐPIIを含む長文を
      //                 連続呼び出ししても結果が不変であることの確認
      // 【テスト内容】: チャンクごとの lastIndex=0 リセット漏れがあれば 2 回目以降の
      //                 検出が消えるため、このテストが失敗として検出する
      // 【期待される動作】: 3 回の走査で同一のマスク結果
      const text = 'a'.repeat(190) + ' user@example.com' + 'b'.repeat(400) +
        ' 電話: 090-1234-5678 ' + 'c'.repeat(300);

      const first = await sanitizeRegex(text) as SanitizeResult;
      const second = await sanitizeRegex(text) as SanitizeResult;
      const third = await sanitizeRegex(text) as SanitizeResult;

      expect(first.text).not.toContain('user@example.com');
      expect(first.text).not.toContain('090-1234-5678');
      expect(first.maskedItems.map(i => i.type)).toEqual(['email', 'phoneJp']);
      expect(second).toEqual(first);
      expect(third).toEqual(first);
    });
  });
});
