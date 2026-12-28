---
mission_id: 20261129-draft-event-edit
pack_version: 1
generated_by: Claude Code
generated_at: 2026-12-28T13:47:33Z
source_commit: f096b8f6b75d703bb737787d19c741fb335c89fd
reviewer: user
decision: pending # pending | approved | changes-requested | rejected
non_merge_root_cause: null # property-gap | evidence-missing | tool-gap | scope-drift | other | null
related:
  brief: ./mission-brief.md
  handoff: ./handoff.md
---

<!-- 記入方法は ../_guides/how-to-merge-rationale.md を参照してください． -->

# Merge-Readiness Pack: 日程調整を締切まで編集できる画面を追加する

## サマリー

- **行ったこと**: 締切前の日程調整を管理者が編集できる画面（`/draft-events/:id/edit`）を追加した．作成画面のフォームを`DraftEventForm.vue`へ切り出して共有し，暫定契約へ`PATCH /draft-events/{id}`とMSWハンドラーを追加した．`SlotGrid`は日付ごとに時間帯が異なる候補も表示し，候補のないセルを塗り分けるようにした．
- **行わなかったこと**: 管理者・タグの編集，既存候補の削除・変更，knoQ swaggerへの暫定契約の移行と実バックエンドとの結合，曜日指定の既存問題，確定済み詳細の文言（Briefの非目標）．
- **線引きの理由**: BriefのIntentとConceptual Plan（A案）に従った．knoQ側の更新処理は未実装で，swaggerとはメソッド（PUT）と候補の形式が異なるため，正式API対応は別作業とした．
- **レビュー推奨箇所**:
  - `src/features/draft-event/forms/draftEventForm.ts`の`toUpdateRequest`と`excludeExistingSlots`（送る内容の決定）．
  - `src/features/draft-event/permissions.ts`（編集可否の唯一の判定）．
  - `src/pages/EditDraftEvent.vue`（ガードと保存後の遷移）．
  - `src/features/draft-event/components/SlotGrid.vue`の`timeSlots`と空セル．

## Property Coverage

| ID  | Brief のプロパティ                                              | 検証                                                                                                  | 証拠                                                                                                     | 状態 |
| --- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---- |
| P1  | 編集の入口は管理者・`open`・締切前のときだけ出る                | `canEditDraftEvent`の境界テスト，詳細・管理画面のmountテスト                                          | `draftEventForm.spec.ts`の`canEditDraftEvent (P1)`，`draftEventEditUi.spec.ts`の`edit entry points (P1)` | pass |
| P2  | 編集できない状態では案内を出し，要求を送らない                  | 非管理者，`closed`，`confirmed`，存在しないIDで編集画面をmountし，フォームの不在とPATCH 0件を確かめた | `draftEventEditUi.spec.ts`の`edit page guards (P2)`                                                      | pass |
| P3  | 既存候補を変えず，同時刻・重複の枠を送らず，回答を保つ          | 変換関数の単体テスト，UIからの保存後に既存候補と回答を比較，MSWの重複除去テスト                       | `candidate conversion`，`editing a draft`，`draft-event PATCH`の各テスト                                 | pass |
| P4  | 変わった項目だけを送り，変えない項目（締切の時刻）を保つ        | `toUpdateRequest`の項目別テスト，UIで送った本文の記録                                                 | `toUpdateRequest (P4)`，`editing a draft`の本文比較                                                      | pass |
| P5  | 成功で戻り先へ移り，失敗では入力を保ってエラーを出す            | `from=manage`／なし／不正値の遷移，400・403・500の上書き応答                                          | `editing a draft (P3, P4, P5)`                                                                           | pass |
| P6  | 作成画面は切り出し前と同じ要求を送る                            | 切り出し前のcommit（71969c1）で先に通した本文比較テストを，切り出し後も実行                           | `create draft page`のテスト，`toCreateRequest`の単体テスト                                               | pass |
| P7  | 時間帯が異なる候補もすべて1回ずつ選べる．揃った表示は不変       | 揃ったデータと揃わないデータでのmount，ボタン数・行・空セル数の比較，全候補の選択                     | `slotGrid.spec.ts`                                                                                       | pass |
| P8  | MSWのPATCHの状態制約，ID払い出し，重複除去，400，反映，リセット | `draftMockApi.spec.ts`への追加，UIテスト環境でのリセット                                              | `draft-event PATCH`，`mock reset after PATCH (P8)`                                                       | pass |

## 変更の全体像

- **主要な変更**:
  - 新規: `EditDraftEvent.vue`，`DraftEventForm.vue`，`forms/draftEventForm.ts`，`permissions.ts`．
  - 変更: `CreateDraftEvent.vue`（フォームを利用），`DraftEventDetail.vue`・`DraftEventManage.vue`（編集の入口），`router/index.ts`，`api.ts`（PATCH），`useDraftEvents.ts`（`updateDraftEvent`），`mocks/handlers.ts`（PATCH），`SlotGrid.vue`，`MultiDatePicker.vue`（`lockedDates`）．
  - テスト: `draftEventForm.spec.ts`，`draftEventEditUi.spec.ts`，`slotGrid.spec.ts`，`multiDatePicker.spec.ts`を追加し，`draftMockApi.spec.ts`と`mockUiSupport.ts`を拡張した．
  - 文書: `MOCKS.md`，Context Card `event-draft-event-domain`，`index.yaml`．
- **影響範囲**:
  - 作成画面の送信内容は変わらない．読み込み失敗の表示位置がフォーム上部へ移り，イベント名の空白だけの入力を送信前に弾くようになった．
  - `SlotGrid`は詳細・管理画面でも使われる．時間帯が揃った既存データの表示は変わらない．
  - 暫定契約へのPATCH追加はバックエンド未実装のため，実APIではまだ動かない．
- **差分**: `71969c1..f096b8f`．次の順に読める．各コミットの時点で型検査とテストが通る．
  1. `bed2584` 作成フォームの切り出し（振る舞いは作成画面だけ）
  2. `7e0cdec` `SlotGrid`の時間行と候補のないセル
  3. `cc3d1ff` `MultiDatePicker`の`lockedDates`
  4. `f12e6a4` 更新APIの暫定契約とモック
  5. `b4406f8` 編集画面
  6. `f096b8f` 詳細・管理画面の編集ボタン

## Evidence and Provenance

| 検証       | 結果 | 実行コマンド                                                                                 | 証拠                                                                                                                                                                                                                                                                                                                          |
| ---------- | ---- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| lint       | pass | `npm run lint`                                                                               | 0 errors，9 warnings（すべて今回変更していないファイルの既存警告）                                                                                                                                                                                                                                                            |
| type check | pass | `npm run type-check`                                                                         | エラーなし                                                                                                                                                                                                                                                                                                                    |
| build      | pass | `npm run build`                                                                              | 成功                                                                                                                                                                                                                                                                                                                          |
| tests      | pass | `npm exec -- vitest run --coverage.enabled=true`                                             | 17ファイル186件成功．着手前は13ファイル133件．全体のstatement 74.52%                                                                                                                                                                                                                                                          |
| 文書       | pass | `npm exec -- prettier --check docs/missions MOCKS.md docs/context-cards`，`git diff --check` | 問題なし                                                                                                                                                                                                                                                                                                                      |
| 画面確認   | pass | `npm run dev:mock`をheadless Chromeで操作                                                    | 詳細・管理画面の編集ボタン，編集画面の固定日付と時間枠，日付を1つ追加して保存した後の詳細を確認した．文字サイズを変えた後は，2026-12-28に両画面のボタンの表示と編集画面への移動だけを確認し直した．締切済み・非管理者の案内は2026-11-29に確認し，以後その表示は変えていない．スクリーンショットはリポジトリ外の作業メモに保存 |

- **対象 commit**: `f096b8f6b75d703bb737787d19c741fb335c89fd`
- **実行環境**: Node `v24.21.0` / npm `11.19.0` / Ubuntu（ローカル）
- **生成日時**: `2026-12-28T13:47:33Z`
- **not-run の理由**: none．ただしClaude Codeをリポジトリ外から起動したため，`.claude/hooks`は動いていない．lint，Prettier，型検査は手で実行した．

## 判断と探索の要約

- 更新はPATCHとし，候補は`additionalCandidateSlots`で追加分だけを送る．部分更新であり，追加のみの制約を要求の形に表すため．knoQ swaggerのPUTとの差はuserがknoQ側へ提案する．
- 送信形式はR-UI暫定の`{timeStart, timeEnd}`のままにし，変換を`forms/draftEventForm.ts`へ集約した．応答の候補の形はswaggerと同じなので，表示側は送信形式に依存しない．
- 編集可否は`permissions.ts`だけで判定し，入口とガードで共有した（テスト設計の案1）．
- 調査中に`SlotGrid`が先頭日付の時刻だけで行を作り，追加した候補が表示されない不具合をモックで再現したため，本ミッションで修正した．
- 画面確認で，候補のないセルと回答0件の候補が見分けられないことが分かり，候補のないセルを塗り分けた．
- userのレビュー（Brief v4）で，追加候補の時間枠を登録済みの範囲に固定した（A案）．作成画面と同じく表が長方形に保たれる．あわせて，回答を出さない編集画面の表が空欄に見える問題に対し，登録済みと追加分を1つの表に「登録済み」「追加」と示すプレビューへ変え，編集ボタンを見出し行の文字リンクから基本情報カードの枠付きボタンへ移した．
- 続くレビュー（Brief v5）で，時間枠を固定した以上は候補の違いが日付だけなので，表は出さず，`MultiDatePicker`に`lockedDates`を加えて登録済みの候補日を選択済み・変更不可で示す形に改めた．表のプレビューと`SlotGrid`の`cellLabel`は取り下げた．`SlotGrid`の選択やドラッグの挙動は変えていないため，スローモート・トリガーには該当しない．
- 続くレビュー（Brief v6）で，追加枠数の表示と時間枠の補足文を不要として削除した．編集ボタンは，カード内では基本情報だけの編集に見えるため，日程調整全体への操作としてタイトル行の右端へ移し，状態のバッジはタイトルの横に置いた．見た目は独自の指定をやめ，既存の`btn-secondary`に揃えた．
- userの指示（2026-12-28）で，編集ボタンと「管理画面へ」の文字サイズの個別指定（13px）を外し，`btn-secondary`の標準（16px）に揃えた．
- push前のテストの見直しで，コードを1か所ずつ壊してテストが落ちるかを確かめた．見逃した箇所のうち，編集画面の概要・締切・公開範囲・招待者の保存と，管理画面で締切後・確定後に編集ボタンを出さないことのテストを追加した．不正な`from`での戻り先は，影響が小さいためテストを追加していない．
- push前にコメントを見直し，コードを読めば分かるもの6件を削除し，2件を短くした．処理は変えていない．

## 承認と逸脱

- **Conceptual Plan 承認**: user / 2026-11-29 / Brief v2
- **受け入れプロパティ承認**: user / 2026-11-29 / Brief v2
- **テスト設計承認**: user / 2026-11-29 / Brief v3
- **CRPack と結果**: 1つ目（A案とP1〜P8）承認，2つ目（テスト設計の案1）承認．
- **Brief からの逸脱**: none（v4〜v6でuserの指摘を反映）
- **外部操作**: none（push，PR，Issueコメントは未実行）

## 未解決事項とリスク

- 実バックエンドとの結合は未確認．knoQの`HandleUpdateDraftEvent`は未実装で，swaggerはPUTと`{date, startTime, endTime}`形式の候補を定義している．
- `SlotGrid`は`timeStart.split('T')`で日付と時刻を取り出すため，実APIがUTC（`Z`）で返すと日付・時刻がずれる．正式API対応時に確認が必要．
- 編集可否は表示時点の`Date.now()`で判定する．画面を開いたまま締切を過ぎた場合，保存時にAPIの403で弾かれ，エラーとして表示される．

## Reviewer Decision

- **decision**: pending
- **コメント**: <構造化された該当項目に紐付けて記録>
