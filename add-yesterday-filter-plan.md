# Plan: 集計対象期間に「前日」ボタンを追加

## Top-Level Overview

集計対象期間（更新日基準）のフィルターボタン群に、新たに **「前日」** ボタンを追加する。  
変更はすべてクライアントサイド（`src/App.tsx` のみ）で完結する。バックエンドへの変更は不要。

---

## Sub-Tasks

### Sub-Task 1: `dateFilter` の型に `'yesterday'` を追加し、判定ロジックを実装する

**Intent**  
`'yesterday'` を有効なフィルター値として型に追加し、`checkDateFilter()` にその判定ケースを実装する。

**Expected Outcomes**  
- `dateFilter` の型が `'yesterday'` を受け付ける
- `checkDateFilter('yesterday')` が「昨日の日付」の `updated_on` のみ `true` を返す

**Todo List**  
1. `src/App.tsx` の line 30：`dateFilter` の `useState` 型を `'yesterday'` を含む型に拡張する  
   `'all' | 'today' | 'yesterday' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'lastYear'`
2. `src/App.tsx` の `checkDateFilter()` 関数（line 311 の `switch` 文）に `case 'yesterday':` を追加する  
   - 昨日の年・月・日を `now` から計算（`now.getDate() - 1` で得た `Date` オブジェクトを使用）
   - `updatedYear === yesterdayYear && updatedMonth === yesterdayMonth && updatedDay === yesterdayDay` を返す

**Relevant Context**  
- `src/App.tsx` line 30: `dateFilter` の state 定義
- `src/App.tsx` lines 297–332: `checkDateFilter()` 関数

**Status**: [ ] pending

---

### Sub-Task 2: フィルターボタン UI に「前日」ボタンを追加する

**Intent**  
「当日」ボタンの直後に「前日」ボタンを追加し、ほかのボタンと同じスタイル・動作を持たせる。

**Expected Outcomes**  
- ボタン列が `全期間 / 当日 / 前日 / 当月 / 前月 / 当年 / 前年` の順に並ぶ
- 「前日」ボタンをクリックすると `dateFilter` が `'yesterday'` にセットされ、ページがリセットされる
- アクティブ時は他ボタンと同じ青ハイライト・ホバー動作を持つ

**Todo List**  
1. `src/App.tsx` の line 737：`(['all', 'today', 'thisMonth', ...]  as const)` の配列に `'yesterday'` を `'today'` の直後に追加する  
   `(['all', 'today', 'yesterday', 'thisMonth', 'lastMonth', 'thisYear', 'lastYear'] as const)`
2. 同じ `labels` オブジェクト（line 738–745）に `yesterday: '前日'` のエントリを追加する

**Relevant Context**  
- `src/App.tsx` lines 737–780: 期間フィルターボタンのレンダリングロップ

**Status**: [ ] pending
