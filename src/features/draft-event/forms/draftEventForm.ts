import type {
  RequestCandidateSlot,
  RequestDraftEvent,
  RequestDraftEventUpdate,
  ResponseDraftEventDetail
} from '/@/features/draft-event/types'

export type DraftEventFormMode = 'create' | 'edit'
export type DateSelectionMode = 'calendar' | 'weekday'

export interface DraftEventFormValues {
  name: string
  description: string
  // 日付入力欄の値（YYYY-MM-DD，日本時間）
  deadline: string
  open: boolean
  admins: string[]
  invitees: string[]
  dateSelectionMode: DateSelectionMode
  candidateDates: string[]
  selectedWeekdays: number[]
  timeStart: string
  timeEnd: string
}

export type DraftEventFormErrors = Partial<
  Record<
    'name' | 'deadline' | 'candidateDates' | 'timeRange' | 'admins',
    string
  >
>

interface SlotRange {
  timeStart: string
  timeEnd: string
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000

export const emptyDraftEventFormValues = (): DraftEventFormValues => ({
  name: '',
  description: '',
  deadline: '',
  open: true,
  admins: [],
  invitees: [],
  dateSelectionMode: 'calendar',
  candidateDates: [],
  selectedWeekdays: [],
  timeStart: '',
  timeEnd: ''
})

const pad = (value: number) => String(value).padStart(2, '0')

// 正式APIでは候補の送信形式が変わる見込みのため，フォーム値から送信候補への変換はここに集める．
export const buildCandidateSlots = (
  dates: string[],
  timeStart: string,
  timeEnd: string
): RequestCandidateSlot[] => {
  const slots: RequestCandidateSlot[] = []
  const [startHour, startMin] = timeStart.split(':').map(Number)
  const [endHour, endMin] = timeEnd.split(':').map(Number)

  for (const date of dates) {
    let currentHour = startHour
    let currentMin = startMin

    while (
      currentHour < endHour ||
      (currentHour === endHour && currentMin < endMin)
    ) {
      const slotStart = `${pad(currentHour)}:${pad(currentMin)}`
      currentMin += 30
      if (currentMin >= 60) {
        currentMin = 0
        currentHour += 1
      }
      const slotEnd = `${pad(currentHour)}:${pad(currentMin)}`
      slots.push({
        timeStart: `${date}T${slotStart}:00+09:00`,
        timeEnd: `${date}T${slotEnd}:00+09:00`
      })
    }
  }

  return slots
}

// オフセット表記が異なっても同じ時刻の枠を同一とみなすため，文字列ではなく時刻値で比べる．
const slotKey = (slot: SlotRange) =>
  `${Date.parse(slot.timeStart)}/${Date.parse(slot.timeEnd)}`

export const excludeExistingSlots = (
  slots: RequestCandidateSlot[],
  existing: SlotRange[]
): RequestCandidateSlot[] => {
  const seen = new Set(existing.map(slotKey))
  return slots.filter((slot) => {
    const key = slotKey(slot)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export const deadlineToDateInput = (deadline: string): string =>
  new Date(Date.parse(deadline) + JST_OFFSET_MS).toISOString().slice(0, 10)

export const dateInputToDeadline = (date: string): string =>
  `${date}T23:59:59+09:00`

const validateTimeRange = (
  values: DraftEventFormValues,
  errors: DraftEventFormErrors
) => {
  if (!values.timeStart || !values.timeEnd) {
    errors.timeRange = '時間枠を設定してください'
  } else if (values.timeStart >= values.timeEnd) {
    errors.timeRange = '終了時刻は開始時刻より後に設定してください'
  }
}

export const validateDraftEventForm = (
  values: DraftEventFormValues,
  mode: DraftEventFormMode
): DraftEventFormErrors => {
  const errors: DraftEventFormErrors = {}

  if (!values.name.trim()) errors.name = 'イベント名を入力してください'
  if (!values.deadline) errors.deadline = '締切日を入力してください'

  // 編集では候補の追加は任意．日付を選んだときだけ時間枠を求める．
  if (mode === 'edit' && values.candidateDates.length > 0)
    validateTimeRange(values, errors)
  if (mode === 'edit') return errors

  if (
    values.dateSelectionMode === 'calendar' &&
    values.candidateDates.length === 0
  ) {
    errors.candidateDates = '候補日を1つ以上選択してください'
  } else if (
    values.dateSelectionMode === 'weekday' &&
    values.selectedWeekdays.length === 0
  ) {
    errors.candidateDates = '候補曜日を1つ以上選択してください'
  }
  validateTimeRange(values, errors)
  if (values.admins.length === 0)
    errors.admins = '管理者を1人以上指定してください'

  return errors
}

export const toCreateRequest = (
  values: DraftEventFormValues
): RequestDraftEvent => ({
  name: values.name,
  description: values.description || undefined,
  deadline: dateInputToDeadline(values.deadline),
  open: values.open,
  admins: values.admins,
  invitees: values.invitees,
  candidateSlots: buildCandidateSlots(
    values.candidateDates,
    values.timeStart,
    values.timeEnd
  ),
  tags: []
})

const MINUTES_PER_DAY = 24 * 60

const jstMinutesOfDay = (time: string) =>
  Math.floor(((Date.parse(time) + JST_OFFSET_MS) % 86_400_000) / 60_000)

const formatMinutes = (minutes: number) =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`

// 作成画面では1つの時間帯を全候補日に当てるため，登録済みの候補は日付×時間帯の長方形になる．
// 編集でも同じ時間帯で日付だけを足し，表の形を崩さない．終了は日をまたがない前提で24:00まで表せるよう分で扱う．
export const existingTimeRange = (
  slots: SlotRange[]
): { timeStart: string; timeEnd: string } | null => {
  if (slots.length === 0) return null
  const starts = slots.map((slot) => jstMinutesOfDay(slot.timeStart))
  const ends = slots.map(
    (slot, index) =>
      starts[index] +
      (Date.parse(slot.timeEnd) - Date.parse(slot.timeStart)) / 60_000
  )
  return {
    timeStart: formatMinutes(Math.min(...starts)),
    timeEnd: formatMinutes(Math.min(MINUTES_PER_DAY, Math.max(...ends)))
  }
}

// 登録済みの候補がある日付（日本時間，YYYY-MM-DD）
export const existingDates = (slots: SlotRange[]): string[] =>
  [...new Set(slots.map((slot) => deadlineToDateInput(slot.timeStart)))].sort()

export const toEditFormValues = (
  draft: ResponseDraftEventDetail
): DraftEventFormValues => ({
  ...emptyDraftEventFormValues(),
  name: draft.name,
  description: draft.description ?? '',
  deadline: deadlineToDateInput(draft.deadline),
  open: draft.open,
  admins: [...draft.admins],
  invitees: [...draft.invitees],
  ...existingTimeRange(draft.candidateSlots)
})

export const additionalSlotsFor = (
  values: DraftEventFormValues,
  existingSlots: SlotRange[]
): RequestCandidateSlot[] => {
  if (values.candidateDates.length === 0) return []
  return excludeExistingSlots(
    buildCandidateSlots(
      values.candidateDates,
      values.timeStart,
      values.timeEnd
    ),
    existingSlots
  )
}

const sameMembers = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id) => b.includes(id))

// 変更した項目だけを送る．特に締切は日付単位の入力なので，触っていなければ元の時刻を保つ．
export const toUpdateRequest = (
  initial: DraftEventFormValues,
  values: DraftEventFormValues,
  existingSlots: SlotRange[]
): RequestDraftEventUpdate => {
  const body: RequestDraftEventUpdate = {}
  if (values.name !== initial.name) body.name = values.name
  if (values.description !== initial.description)
    body.description = values.description
  if (values.open !== initial.open) body.open = values.open
  if (values.deadline !== initial.deadline)
    body.deadline = dateInputToDeadline(values.deadline)
  if (!sameMembers(values.invitees, initial.invitees))
    body.invitees = values.invitees
  const additional = additionalSlotsFor(values, existingSlots)
  if (additional.length > 0) body.additionalCandidateSlots = additional
  return body
}
