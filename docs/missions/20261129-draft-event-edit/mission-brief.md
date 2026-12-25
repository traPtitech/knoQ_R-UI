---
mission_id: 20261129-draft-event-edit
branch: mission/20261129-draft-event-edit
status: active # draft | active | blocked | closed
owner: user
assignee: Claude Code
created: 2026-11-29
last_updated: 2026-12-25
brief_version: 6
github_issue: https://github.com/traPtitech/knoQ_R-UI/issues/212
issue_status: approved-created # not-applicable | draft | approved-created
approvals:
  conceptual_plan: approved # pending | approved | changes-requested
  acceptance_properties: approved # pending | approved | changes-requested
  test_design: approved # pending | approved | changes-requested
related:
  handoff: ./handoff.md
  merge_rationale: ./merge-rationale.md
---

<!-- 記入方法は ../_guides/how-to-mission-brief.md を参照してください． -->

# Mission Brief: 日程調整を締切まで編集できる画面を追加する

Issue #212への対応である．Issueは既存で，新規作成はしない．基点は`origin/feat/pages`（71969c1）とする．更新APIのメソッド，送信形式，編集対象，候補の追加範囲は，着手前の相談でuserと合意した（下記Intentの制約）．Conceptual Planと受け入れプロパティの承認待ちである．

## Intent

- **動機**: 日程調整は作成後に名前，概要，締切，招待者，候補日時を変更できない．誤りを直すには削除して作り直すしかなく，集まった回答が失われる．
- **目的**: 管理者が，受付中かつ締切前の日程調整を編集画面で更新できる．既存の候補日時とそれへの回答は保たれ，候補は追加だけできる．
- **スコープ内**:
  - `/draft-events/:id/edit`の編集画面（`src/pages/EditDraftEvent.vue`）とルート登録．
  - 作成画面のフォームを`src/features/draft-event/components/DraftEventForm.vue`へ切り出し，作成と編集で共有する．
  - 暫定HTTP契約への`PATCH /draft-events/{id}`追加，`useDraftEvents`の更新関数，MSWの更新ハンドラー．
  - 詳細画面と管理画面に，編集可能な管理者だけへ「編集」の入口を出す．
  - `SlotGrid.vue`が，日付ごとに時間帯が異なる候補もすべて表示するよう修正する．
  - 関連するテスト，`MOCKS.md`の対応範囲，Context Card `event-draft-event-domain`の更新．
- **非目標**:
  - 管理者とタグの編集（`RequestDraftEventUpdate`に含まれないため）．
  - 既存候補の削除・変更．
  - knoQのswagger（`RequestCandidateSlot = {date, startTime, endTime}`など）への暫定契約の移行と，実バックエンドとの結合確認．knoQ側の更新処理は未実装である．
  - 「曜日で指定」が候補を生成しない既存の問題の修正．編集画面では曜日指定を出さない．
  - 確定済みの詳細画面が締切前でも「締切を過ぎたため」と表示する既存の文言．
  - 一覧画面の変更．
- **制約**:
  - must: 更新は`PATCH /draft-events/{id}`とし，本文は`types.ts`の`RequestDraftEventUpdate`を使う．候補は`additionalCandidateSlots`で追加分だけを送る．
  - must: 候補の追加は日付だけとし，時間枠は登録済みの候補の範囲（日本時間）に固定する．作成画面と同じく表を日付×時間帯の長方形に保つためである（v4で変更）．既存の候補と同じ時刻の枠は，`Date.parse`の値で比較して送信前に除く．
  - must: フォーム値から送信候補への変換と重複除去は，作成と編集で共有する1つの純粋関数にまとめる．正式API移行時の差し替え点にするためである．
  - must: 作成画面が送るリクエストは，切り出しの前後で変わらない．
  - must: `docs/conventions.md`に従う．`schema.d.ts`は編集しない．draft-eventの通信は`draftApiClient`を使う．
  - must: push，PR作成，Issueへのコメントは行わない．ローカルcommitは可とし，push前に必ずuserが確認する．
  - should: 締切日を変更していなければ`deadline`を送らない．時刻付きの締切が23:59:59に変わるのを防ぐためである．
  - should: 保存後の戻り先は`?from=manage`で受け，指定がなければ詳細画面へ戻す．URLの直接入力で`router.back()`が意図しない遷移になるのを避ける．

## Conceptual Plan

- **候補と比較**:
  - A．フォームを`DraftEventForm.vue`へ切り出し，既存候補の有無や曜日指定の表示をpropsで切り替える．Issueの指示どおりで，作成と編集の入力UIが揃う．作成画面の回帰に注意が要る．
  - B．編集画面を独立に書き，作成画面は触らない．回帰の危険はないが，入力UIと検証が二重になり，片方だけが直る状態を生む．
- **合意するアプローチ**: Aを推奨する．順序は次のとおり．
  1. 候補の変換・重複除去関数を切り出し，作成画面の送信内容が変わらないことを先に固定する．
  2. フォームを`DraftEventForm.vue`へ切り出し，作成画面をそれで組み直す．
  3. 暫定契約へPATCHを追加し，`useDraftEvents`とMSWハンドラーを実装する．
  4. `SlotGrid.vue`の時間行を，全日付の開始時刻の和集合から作る．
  5. 編集画面，ルート，詳細・管理画面の入口を追加する．
  6. テスト，`MOCKS.md`，Context Cardを更新し，`dev:mock`で画面を確認する．
- **チェックポイント**:
  - 手順2の後：作成画面の既存テストと送信内容のテストが通ること．
  - 手順6の後：自動検証の結果と，編集前後の画面スクリーンショットをuserが確認する．
- **スローモート・トリガー**:
  - 応答型（`ResponseDraftEventDetail`など）や，PATCH以外の暫定契約を変える必要が出たとき．
  - `SlotGrid.vue`の修正が時間行の算出以外（選択やドラッグの挙動）に及ぶとき．
  - 作成画面の送信内容や`pendingEventCreation`の橋渡しに影響が出るとき．
  - 依存パッケージの追加が必要になったとき．
- **承認**: approved（A案）
- **承認者 / 日時 / 根拠**: user / 2026-11-29 / CRPackで提示したA案と手順への「よさそう」との回答

## Property-controlled Acceptance

| ID  | プロパティまたは不変量                                                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | 詳細画面と管理画面の「編集」は，閲覧者が管理者で，statusが`open`で，締切が現在より後のときだけ表示される．それ以外の組み合わせでは表示されない．                                                                             |
| P2  | 編集画面は，非管理者，締切後，`closed`，`confirmed`，存在しないIDのいずれかではフォームを出さず案内を表示し，更新要求を送らない．                                                                                            |
| P3  | 編集から送る要求は，既存候補を削除・変更する手段を持たない．`additionalCandidateSlots`には既存候補と同時刻の枠も，同じ枠の重複も含まない．保存後も既存候補の`slotId`とそれへの回答は保たれる．                               |
| P4  | 更新要求には，編集画面を開いた時点の値から変わった項目だけが含まれる．変更した項目は保存後の詳細に反映され，変更しなかった項目（締切の時刻を含む）は保たれる．                                                               |
| P5  | 保存に成功すると戻り先（`from=manage`なら管理画面，それ以外は詳細画面）へ移り，変更が表示される．失敗（400・403・500）では編集画面に留まり，入力を保ったままエラーを表示する．                                               |
| P6  | 作成画面は，同じ入力に対して切り出し前と同じ作成要求を送り，成功後に詳細画面へ移る．                                                                                                                                         |
| P7  | `SlotGrid`は，日付ごとに時間帯が異なる候補でも，すべての候補をちょうど1回ずつ選択可能なセルとして表示する．全日付で時間帯が同じ候補の表示は変わらない．                                                                      |
| P8  | MSWのPATCHは，`open`かつ締切前の日程調整だけを更新し，それ以外は403を返す．追加候補にIDを払い出し，既存と同時刻の枠を除き，存在しないユーザーは400とする．更新は後続の詳細・集計の取得に反映され，リセットで初期状態へ戻る． |

- **プロパティ承認**: approved
- **承認者 / 日時 / 根拠**: user / 2026-11-29 / CRPackで提示したP1〜P8への「よさそう」との回答

### Test Design Consultation

以下は2つ目のCRPackで提示中の案である．UIテストは`tests/unit/mockUiSupport.ts`の`mountPage`（MSW，固定時刻，memory router）を使う．`mountPage`のrouteに編集画面と作成画面を加える．要求本文は`server.events`の`request:start`で記録する．

| ID   | テスト方法                                                                                                                      | 失敗経路 / 回帰境界                                            | 期待する機械可読な証拠                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------ |
| P1   | 詳細・管理画面をMSW付きでmountし，既定シナリオの4状態（管理者×受付中，非管理者，締切後，確定済み）で入口の有無を確かめる        | 締切ちょうど（時刻固定），`me`未取得の間                       | Vitestの結果                                     |
| P2   | 編集画面を各状態とIDなしでmountし，案内の表示とPATCH要求が0件であることを確かめる                                               | 読込中の一瞬にフォームが出ないこと                             | Vitestの結果，MSWの要求記録                      |
| P3   | 変換・重複除去関数の単体テストと，MSW経由で保存後の候補・回答を比べるテスト                                                     | オフセット表記の違う同時刻，同じ日付の再選択，時間枠の一部重複 | Vitestの結果                                     |
| P4   | 編集画面で項目を1つずつ変えて保存し，要求本文を記録して比べる                                                                   | 締切日を変えない場合，変えて戻した場合                         | Vitestの結果，要求本文                           |
| P5   | 成功時の遷移先と表示，`server.use`で400・403・500を返したときの表示と入力保持を確かめる                                         | `from`なし，不正な`from`                                       | Vitestの結果                                     |
| P6   | 既存の`draftEventCreation.spec.ts`に加え，作成要求の本文を固定値と比べる                                                        | 時間枠の端（終了が30分区切りでない場合），複数日               | Vitestの結果                                     |
| P7   | `SlotGrid`を，時間帯が揃った候補と揃わない候補でmountし，ボタン数と候補数，行の並びを比べる                                     | 候補0件，1日だけ，日付をまたがない範囲                         | Vitestの結果                                     |
| P8   | `draftMockApi.spec.ts`にPATCHの成功，403，400，重複除去，後続GETへの反映，リセットを追加する                                    | 締切ちょうど，`confirmed`，存在しないID（404）                 | Vitestの結果                                     |
| 全体 | `npm run lint`，`npm run type-check`，`npm run build`，`npm exec -- vitest run --coverage.enabled=true`，`dev:mock`での画面確認 | hookが読み込まれない実行環境のため，lint・型検査は手で実行する | コマンド出力，対象commit SHA，スクリーンショット |

- **テスト設計承認**: approved（案1）
- **承認者 / 日時 / 根拠**: user / 2026-11-29 / 2つ目のCRPackで，編集可否を純粋関数`canEditDraftEvent`に集約し境界を単体テスト，画面は代表状態で配線を確かめる案1を承認

## Autonomy Envelope

### may_decide

- 承認前の読み取り調査，ミッション文書の整備，破棄可能な検証．
- 両ゲートの承認後の，範囲内のファイル分割，命名，props設計，画面の文言，テストデータ，内部状態管理．
- 更新APIに対応するための最小限の`MOCKS.md`とContext Cardの更新．
- このブランチへのローカルcommit．

### must_consult

- Conceptual Plan または受け入れプロパティを確定，変更するとき
- プロパティとテスト方法，失敗境界，期待する証拠の対応を確定，変更するとき
- Brief で承認済みの範囲を越えて，スコープ，制約，公開 API，ユーザー向け挙動を変更するとき
- Issue 作成，コメント，push，PR，デプロイなど外部へ影響する操作を行うとき．pushの前には必ずuserが変更を確認する．
- スローモート・トリガーに該当したとき．上申先はuserとする．

### prohibited

- push，PR作成，Issueへのコメントを，userの明示的な承認なしに行うこと．
- `src/lib/api/schema.d.ts`の手編集．
- `parallel-feature-development`や`start-multi-mission`による新しいworktreeやブランチの作成．並列作業はuser側の仕組みで行う．
- 共有のgit stashの使用．
- knoQバックエンドのリポジトリの変更．

上申は[共通CRPack形式](../README.md#実装前に計画とテスト設計を承認する)で提示し，明示的な承認を記録してから進めます．

## Context Pointers

| 強度   | ソース                                                       | 読む条件 / 用途                                                | 最終確認日 |
| ------ | ------------------------------------------------------------ | -------------------------------------------------------------- | ---------- |
| must   | `AGENTS.md`，`CLAUDE.md`，`docs/conventions.md`              | 着手前                                                         | 2026-11-29 |
| must   | `docs/context-cards/event-draft-event-domain.md`             | draft-eventの型，暫定契約，作成からイベントへの橋渡し          | 2026-11-29 |
| must   | `docs/context-cards/frontend-architecture-routing.md`        | ページとルートの追加                                           | 2026-11-29 |
| must   | `MOCKS.md`                                                   | MSWハンドラーの追加，起動，テストでの使い方                    | 2026-11-29 |
| should | `docs/context-cards/api-data-schema.md`                      | 暫定契約へPATCHを追加するとき                                  | 2026-11-29 |
| should | `docs/context-cards/ui-design-system.md`                     | フォームと入口ボタンのスタイル                                 | 2026-11-29 |
| should | `docs/context-cards/quality-tooling.md`                      | 検証コマンドの実行                                             | 2026-11-29 |
| should | knoQ `docs/swagger.yaml`（main ebea203）の`updateDraftEvent` | 正式API側の仕様との差分を確認するとき（PUT，候補の形が異なる） | 2026-11-29 |

- **調査事項**: なし（2026-11-29に`mockUiSupport.ts`を確認した．着手前の`vitest run`は13ファイル133件が成功）．

## Current State

- **完了**: 手順1〜6の実装，P1〜P8の検証，`dev:mock`での画面確認，Merge-Readiness Packの作成．v4〜v6のレビュー指摘（時間枠の固定，登録済み候補日の表示，編集ボタンの位置，補足文の削除）への対応．コミットの再構成（コード6件と文書1件）．
- **進行中**: userのレビュー待ち．未push．
- **次の一手**: userが差分とMerge-Readiness Packを確認する．push・PRはuserの確認後に行う．
- 詳細は `handoff.md` を参照します．

## Changelog

| version | date       | 変更内容                                                                                                                        | 理由 / 承認                                                     |
| ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1       | 2026-11-29 | 初版                                                                                                                            | Issue #212への対応．start-missionの利用をuserが2026-11-29に指示 |
| 2       | 2026-11-29 | Conceptual PlanとP1〜P8の承認を記録，テスト設計案を具体化                                                                       | user承認 2026-11-29                                             |
| 3       | 2026-11-29 | テスト設計（案1）の承認を記録，status: active                                                                                   | user承認 2026-11-29                                             |
| 4       | 2026-11-29 | 追加候補の時間枠を登録済みの範囲に固定，編集画面の表を登録済み＋追加分のプレビューに変更，編集ボタンを基本情報カードへ移動      | userのレビュー指摘 2026-11-29（A案を選択）                      |
| 5       | 2026-11-30 | 編集画面の候補の表をやめ，カレンダーで登録済みの候補日を選択済み・変更不可として示す                                            | userのレビュー指摘 2026-11-30                                   |
| 6       | 2026-12-25 | 追加枠数の表示と時間枠の補足文を削除，編集ボタンをタイトル行へ移し`btn-secondary`に統一，レビューしやすい単位へコミットを再構成 | userのレビュー指摘と指示 2026-12-25                             |
