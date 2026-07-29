# 電話問い合わせ比率の計算式修正プラン

## Top-Level Overview

「電話問い合わせ比率」テーブルの計算式・表示を以下の仕様に修正する。

**計算式**
- 分母（総数）：プロジェクト `01.システムＱ＆Ａ` における担当者の親チケット総数（ステータス・チャネル問わず）
- 分子（電話件数）：上記の中で `inquiry_channel === '電話'` の親チケット数（ステータス問わず）
- 比率：電話件数 ÷ 総数 × 100

**テーブル列構成（4列）**
1. 担当者
2. 総数（分母）→ クリックでポップアップ
3. 電話件数（分子）
4. 電話問い合わせ比率

---

## Sub-Tasks

### Sub-Task 1: `phoneRatioData` の計算式変更

**Intent**
`src/App.tsx` の `phoneRatioData` useMemo の計算式を変更する。

**変更前**
- 分母: プロジェクト `01.システムＱ＆Ａ` の担当者の親チケット総数
- 分子: 上記の中で `inquiry_channel === '電話'` かつ `status === '完了'`
- 戻り値キー: `totalParentCount`, `phoneCompletedCount`

**変更後**
- 分母: プロジェクト `01.システムＱ＆Ａ` の担当者の親チケット総数（変更なし）
- 分子: 上記の中で `inquiry_channel === '電話'`（`status === '完了'` 条件を削除）
- 戻り値キー: `totalCount`（分母）, `phoneCount`（分子）に変更

**Relevant Context**
- `src/App.tsx` Line 481–517 (`phoneRatioData` useMemo)

**Todo List**
1. `phoneCompletedCount` のフィルター条件から `issue.status === '完了'` を削除
2. 変数名 `phoneCompletedCount` → `phoneCount`、`totalParentCount` → `totalCount` に変更
3. 戻り値オブジェクトのキーも同様に更新（`ratio` の分母も `totalCount` に）

**Status**: [ ] pending

---

### Sub-Task 2: ポップアップハンドラー `handleTotalParentClick` の変更

**Intent**
「総数」クリック時のポップアップで表示するチケット一覧を、分母と同じ条件（プロジェクト `01.システムＱ＆Ａ` の担当者の親チケット全数）に合わせる。

**現状**
- フィルター: プロジェクト `01.システムＱ＆Ａ` ＋ 担当者 ＋ 親チケット → 全件（分母と同じ条件のため変更不要）
- タイトル: `${assignee} の電話問い合わせ対象親チケット一覧`

**変更箇所**
- タイトルのみ変更: `${assignee} の問い合わせ総数 親チケット一覧`

**Relevant Context**
- `src/App.tsx` Line 128–145 (`handleTotalParentClick`)

**Todo List**
1. `setSelectedTicketPopup` のタイトル文字列を変更

**Status**: [ ] pending

---

### Sub-Task 3: テーブル表示の変更（4列構成）

**Intent**
テーブルの列名・参照データを新しい計算式に合わせて更新する。

**変更前 (4列)**
1. 担当者
2. 電話完了数（親） → `row.phoneCompletedCount`（件数表示）
3. 総親チケット数 → `row.totalParentCount`（クリックでポップアップ）
4. 電話問い合わせ比率 → `row.ratio`

**変更後 (4列)**
1. 担当者
2. 総数 → `row.totalCount`（クリックでポップアップ）
3. 電話件数 → `row.phoneCount`（件数表示）
4. 電話問い合わせ比率 → `row.ratio`

**Relevant Context**
- `src/App.tsx` Line 910–993 (テーブル thead / tbody)

**Todo List**
1. `<thead>` の列順を変更（総数を2列目、電話件数を3列目）および列名を更新
2. `<tbody>` の各行の列順・参照キーを更新（クリック可能なのは`row.totalCount`の列）
3. `row.phoneCompletedCount` → `row.phoneCount`、`row.totalParentCount` → `row.totalCount` に変更

**Status**: [ ] pending
