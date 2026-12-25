import type { ResponseDraftEvent } from '/@/features/draft-event/types'

export type DraftEditBlockReason = 'not-admin' | 'not-editable'

type EditTarget = Pick<ResponseDraftEvent, 'admins' | 'status' | 'deadline'>

// 入口の表示と編集画面のガードで判定がずれないよう，編集可否はここだけで決める．
export const draftEditBlockReason = (
  draft: EditTarget,
  userId: string | undefined,
  now: number
): DraftEditBlockReason | null => {
  if (!userId || !draft.admins.includes(userId)) return 'not-admin'
  if (draft.status !== 'open' || Date.parse(draft.deadline) <= now)
    return 'not-editable'
  return null
}

export const canEditDraftEvent = (
  draft: EditTarget,
  userId: string | undefined,
  now: number
): boolean => draftEditBlockReason(draft, userId, now) === null
