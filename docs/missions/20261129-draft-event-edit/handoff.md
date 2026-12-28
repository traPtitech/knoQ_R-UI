---
mission_id: 20261129-draft-event-edit
handoff_version: 1
from: Claude Code
to: user
created_at: 2026-12-28T13:47:33Z
brief_ref: ./mission-brief.md
brief_version: 6
source_commit: f096b8f6b75d703bb737787d19c741fb335c89fd
---

<!-- 記入方法は ../_guides/how-to-handoff.md を参照してください． -->

# Handoff / Continuity Pack: 日程調整を締切まで編集できる画面を追加する

## Current State

- **完了**: Briefの手順1〜6を実装し，P1〜P8の検証と画面確認を終えた．Merge-Readiness Packを作成した．
- **進行中**: なし．変更はすべてローカルcommit済みで，未pushである．
- **次の一手**: userが差分とMerge-Readiness Packを確認する．承認後，userの確認のうえでpushとPR作成を行う．

## 有効な決定と根拠

| 決定                                                         | 根拠                                                           | Brief 反映 |
| ------------------------------------------------------------ | -------------------------------------------------------------- | ---------- |
| 更新は`PATCH`，候補は`additionalCandidateSlots`で追加分だけ  | 部分更新であり，追加のみの制約を要求の形に表すため             | yes        |
| 送信形式は暫定の`{timeStart, timeEnd}`，変換は1関数に集約    | 正式APIの形式が未確定．差し替え点を1か所にするため             | yes        |
| 編集可否は`permissions.ts`だけで判定                         | 入口とガードの判定がずれないようにするため（テスト設計の案1）  | yes        |
| `SlotGrid`の時間行を全日付から作り，候補のないセルを塗り分け | 追加した候補を表示し，回答0件の候補と区別するため              | yes        |
| 追加候補の時間枠は登録済みの範囲に固定（A案）                | 表を長方形に保つため．userのレビュー指摘                       | yes        |
| 編集の入口はタイトル行の`btn-secondary`ボタン                | カード内では基本情報だけの編集に見えるため．userのレビュー指摘 | yes        |
| ローカルcommitは可，push前にuserが確認                       | userの指示（2026-11-29）                                       | yes        |

## 最小再開コンテキスト

| 強度   | ポインタ                                         | 必要な理由                    | 出所 / 最終確認日     |
| ------ | ------------------------------------------------ | ----------------------------- | --------------------- |
| must   | `mission-brief.md`                               | 契約と承認状態                | Brief v6 / 2026-12-25 |
| must   | `merge-rationale.md`                             | 検証結果と残るリスク          | f096b8f / 2026-12-28  |
| should | `docs/context-cards/event-draft-event-domain.md` | draft-eventの契約と更新の扱い | f096b8f / 2026-12-28  |

## 未解決事項と上申

- **blocker**: none（実バックエンドとの結合はknoQ側の実装待ちで，本ミッションの範囲外）
- **承認待ち CRPack**: none
- **未回答の問い**: none

## 検証状態

| コマンド / 確認                                  | 結果 | 実行日時             | 証拠                       |
| ------------------------------------------------ | ---- | -------------------- | -------------------------- |
| `npm run lint`                                   | pass | 2026-12-28T13:47:33Z | 0 errors，既存の警告9件    |
| `npm run type-check`                             | pass | 2026-12-28T13:47:33Z | エラーなし                 |
| `npm run build`                                  | pass | 2026-12-28T13:47:33Z | 成功                       |
| `npm exec -- vitest run --coverage.enabled=true` | pass | 2026-12-28T13:47:33Z | 17ファイル186件成功        |
| `dev:mock`での画面確認                           | pass | 2026-12-25 / 12-28   | Merge-Readiness Packを参照 |

## 探索へのポインタ

- 調査の経緯と画面のスクリーンショットは，リポジトリ外のuserの作業メモにある．結論はBriefとMerge-Readiness Packへ反映済み．

## 再開手順

1. `mission-brief.md` でスコープ，プロパティ，承認状態を確認します．
2. この Pack の Current State と有効な決定を確認します．
3. 指定されたコンテキストだけを読み，次の一手から再開します．
