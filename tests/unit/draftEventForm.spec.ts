import { describe, expect, it } from 'vitest'
import {
  buildCandidateSlots,
  emptyDraftEventFormValues,
  toCreateRequest,
  validateDraftEventForm,
  type DraftEventFormValues
} from '/@/features/draft-event/forms/draftEventForm'

const values = (
  overrides: Partial<DraftEventFormValues> = {}
): DraftEventFormValues => ({ ...emptyDraftEventFormValues(), ...overrides })

describe('candidate conversion (P6)', () => {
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

describe('validateDraftEventForm', () => {
  it('keeps the create requirements', () => {
    expect(Object.keys(validateDraftEventForm(values())).sort()).toEqual([
      'admins',
      'candidateDates',
      'deadline',
      'name',
      'timeRange'
    ])
  })
})
