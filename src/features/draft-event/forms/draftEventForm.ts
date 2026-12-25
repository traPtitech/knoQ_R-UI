import type {
  RequestCandidateSlot,
  RequestDraftEvent
} from '/@/features/draft-event/types'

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
  values: DraftEventFormValues
): DraftEventFormErrors => {
  const errors: DraftEventFormErrors = {}

  if (!values.name.trim()) errors.name = 'イベント名を入力してください'
  if (!values.deadline) errors.deadline = '締切日を入力してください'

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
