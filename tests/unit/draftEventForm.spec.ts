import { describe, expect, it } from 'vitest'
import {
  additionalSlotsFor,
  buildCandidateSlots,
  deadlineToDateInput,
  emptyDraftEventFormValues,
  excludeExistingSlots,
  existingDates,
  existingTimeRange,
  toCreateRequest,
  toEditFormValues,
  toUpdateRequest,
  validateDraftEventForm,
  type DraftEventFormValues
} from '/@/features/draft-event/forms/draftEventForm'
import {
  canEditDraftEvent,
  draftEditBlockReason
} from '/@/features/draft-event/permissions'
import type { ResponseDraftEventDetail } from '/@/features/draft-event/types'

const draft = (
  overrides: Partial<ResponseDraftEventDetail> = {}
): ResponseDraftEventDetail => ({
  draftEventId: 'draft-1',
  name: '進捗会',
  description: '説明',
  open: true,
  deadline: '2026-12-10T14:49:24.618+09:00',
  status: 'open',
  admins: ['admin'],
  invitees: ['a', 'b'],
  createdAt: '2026-11-01T00:00:00+09:00',
  updatedAt: '2026-11-01T00:00:00+09:00',
  candidateSlots: [
    {
      slotId: 's1',
      timeStart: '2026-12-12T14:00:00+09:00',
      timeEnd: '2026-12-12T14:30:00+09:00'
    },
    {
      slotId: 's2',
      timeStart: '2026-12-12T14:30:00+09:00',
      timeEnd: '2026-12-12T15:00:00+09:00'
    }
  ],
  tags: [],
  ...overrides
})

const values = (
  overrides: Partial<DraftEventFormValues> = {}
): DraftEventFormValues => ({ ...emptyDraftEventFormValues(), ...overrides })

describe('canEditDraftEvent (P1)', () => {
  const deadline = Date.parse('2026-12-10T14:49:24.618+09:00')

  it('allows only an admin of an open draft before the deadline', () => {
    expect(canEditDraftEvent(draft(), 'admin', deadline - 1)).toBe(true)
  })

  it.each([
    ['at the deadline', 'admin', deadline, 'not-editable'],
    ['after the deadline', 'admin', deadline + 1, 'not-editable'],
    ['for a non-admin', 'a', deadline - 1, 'not-admin'],
    ['before the user is known', undefined, deadline - 1, 'not-admin']
  ] as const)('rejects %s', (_, userId, now, reason) => {
    expect(draftEditBlockReason(draft(), userId, now)).toBe(reason)
    expect(canEditDraftEvent(draft(), userId, now)).toBe(false)
  })

  it.each(['closed', 'confirmed'] as const)(
    'rejects a %s draft even before the deadline',
    (status) => {
      expect(draftEditBlockReason(draft({ status }), 'admin', 0)).toBe(
        'not-editable'
      )
    }
  )
})

describe('candidate conversion (P3, P6)', () => {
  it('builds 30-minute slots for every date in JST', () => {
    expect(
      buildCandidateSlots(['2026-12-01', '2026-12-02'], '10:00', '11:00')
    ).toEqual([
      {
        timeStart: '2026-12-01T10:00:00+09:00',
        timeEnd: '2026-12-01T10:30:00+09:00'
      },
      {
        timeStart: '2026-12-01T10:30:00+09:00',
        timeEnd: '2026-12-01T11:00:00+09:00'
      },
      {
        timeStart: '2026-12-02T10:00:00+09:00',
        timeEnd: '2026-12-02T10:30:00+09:00'
      },
      {
        timeStart: '2026-12-02T10:30:00+09:00',
        timeEnd: '2026-12-02T11:00:00+09:00'
      }
    ])
  })

  it('excludes slots at the same instant as existing ones, regardless of offset notation', () => {
    const existing = [
      {
        timeStart: '2026-12-12T05:00:00.000Z',
        timeEnd: '2026-12-12T05:30:00.000Z'
      }
    ]
    expect(
      excludeExistingSlots(
        buildCandidateSlots(['2026-12-12'], '14:00', '15:00'),
        existing
      )
    ).toEqual([
      {
        timeStart: '2026-12-12T14:30:00+09:00',
        timeEnd: '2026-12-12T15:00:00+09:00'
      }
    ])
  })

  it('drops duplicates within the request and keeps partial overlaps of a wider range', () => {
    const slot = {
      timeStart: '2026-12-12T15:00:00+09:00',
      timeEnd: '2026-12-12T15:30:00+09:00'
    }
    expect(excludeExistingSlots([slot, slot], [])).toEqual([slot])
    const added = additionalSlotsFor(
      values({
        candidateDates: ['2026-12-12'],
        timeStart: '13:00',
        timeEnd: '16:00'
      }),
      draft().candidateSlots
    )
    expect(added.map((item) => item.timeStart.slice(11, 16))).toEqual([
      '13:00',
      '13:30',
      '15:00',
      '15:30'
    ])
  })

  it('creates the same request body as before the form extraction', () => {
    expect(
      toCreateRequest(
        values({
          name: '回帰確認',
          deadline: '2026-12-05',
          admins: ['admin'],
          invitees: ['a'],
          candidateDates: ['2026-12-12'],
          timeStart: '10:00',
          timeEnd: '11:00'
        })
      )
    ).toEqual({
      name: '回帰確認',
      description: undefined,
      deadline: '2026-12-05T23:59:59+09:00',
      open: true,
      admins: ['admin'],
      invitees: ['a'],
      candidateSlots: buildCandidateSlots(['2026-12-12'], '10:00', '11:00'),
      tags: []
    })
  })
})

describe('existingTimeRange', () => {
  it('takes the JST range covering every existing slot', () => {
    expect(existingTimeRange(draft().candidateSlots)).toEqual({
      timeStart: '14:00',
      timeEnd: '15:00'
    })
    expect(
      existingTimeRange([
        {
          timeStart: '2026-12-12T14:30:00.000Z',
          timeEnd: '2026-12-12T15:00:00.000Z'
        }
      ])
    ).toEqual({ timeStart: '23:30', timeEnd: '24:00' })
    expect(existingTimeRange([])).toBeNull()
  })

  it('lists existing dates in JST without duplicates', () => {
    expect(
      existingDates([
        ...draft().candidateSlots,
        {
          timeStart: '2026-12-12T15:30:00.000Z',
          timeEnd: '2026-12-12T16:00:00.000Z'
        }
      ])
    ).toEqual(['2026-12-12', '2026-12-13'])
  })

  it('prefills the edit form with the existing range', () => {
    expect(toEditFormValues(draft())).toMatchObject({
      timeStart: '14:00',
      timeEnd: '15:00'
    })
  })
})

describe('toUpdateRequest (P4)', () => {
  const initial = toEditFormValues(draft())

  it('starts from the current values with the deadline as a JST date', () => {
    expect(initial).toMatchObject({
      name: '進捗会',
      description: '説明',
      deadline: '2026-12-10',
      open: true,
      invitees: ['a', 'b'],
      candidateDates: []
    })
    expect(deadlineToDateInput('2026-12-10T15:30:00.000Z')).toBe('2026-12-11')
  })

  it('sends nothing when nothing changed, regardless of invitee order', () => {
    expect(toUpdateRequest(initial, { ...initial }, [])).toEqual({})
    expect(
      toUpdateRequest(initial, { ...initial, invitees: ['b', 'a'] }, [])
    ).toEqual({})
  })

  it.each([
    ['name', { name: '新しい名前' }, { name: '新しい名前' }],
    ['description', { description: '' }, { description: '' }],
    ['open', { open: false }, { open: false }],
    [
      'deadline',
      { deadline: '2026-12-11' },
      { deadline: '2026-12-11T23:59:59+09:00' }
    ],
    ['invitees', { invitees: ['a'] }, { invitees: ['a'] }]
  ] as const)('sends only %s when it changed', (_, change, expected) => {
    expect(toUpdateRequest(initial, { ...initial, ...change }, [])).toEqual(
      expected
    )
  })

  it('sends only new candidates, never existing ones', () => {
    const body = toUpdateRequest(
      initial,
      {
        ...initial,
        candidateDates: ['2026-12-12'],
        timeStart: '14:00',
        timeEnd: '15:00'
      },
      draft().candidateSlots
    )
    expect(body).toEqual({})
  })
})

describe('validateDraftEventForm', () => {
  it('does not require candidates when editing, but requires a time range once dates are chosen', () => {
    const base = values({ name: 'x', deadline: '2026-12-10' })
    expect(validateDraftEventForm(base, 'edit')).toEqual({})
    expect(
      validateDraftEventForm(
        { ...base, candidateDates: ['2026-12-12'] },
        'edit'
      )
    ).toHaveProperty('timeRange')
  })

  it('keeps the create requirements', () => {
    expect(
      Object.keys(validateDraftEventForm(values(), 'create')).sort()
    ).toEqual(['admins', 'candidateDates', 'deadline', 'name', 'timeRange'])
  })
})
