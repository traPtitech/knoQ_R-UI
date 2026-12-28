// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import {
  environment,
  mountPage,
  clickButton,
  recordRequests
} from './mockUiSupport'

const { default: CreateDraftEvent } =
  await import('/@/pages/CreateDraftEvent.vue')
const { default: MultiDatePicker } =
  await import('/@/components/UI/Form/MultiDatePicker.vue')
const { default: SelectMenu } = await import('/@/components/UI/SelectMenu.vue')
const { context } = environment

const chooseDates = async (wrapper: VueWrapper, dates: string[]) => {
  wrapper.findComponent(MultiDatePicker).vm.$emit('update:modelValue', dates)
  await wrapper.vm.$nextTick()
}

const chooseTimeRange = async (
  wrapper: VueWrapper,
  start: string,
  end: string
) => {
  await wrapper.get('select[aria-label="開始"]').setValue(start)
  await wrapper.get('select[aria-label="終了"]').setValue(end)
}

describe('create draft page', () => {
  it('sends the same create request for the same input (P6)', async () => {
    const requests = recordRequests()
    const { wrapper, router } = await mountPage(
      CreateDraftEvent,
      '/draft-events/new'
    )
    await vi.waitFor(() =>
      expect(wrapper.find('#event-name').exists()).toBe(true)
    )
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain(
        context.state.users.find(
          (user) => user.userId === context.state.currentUserId
        )!.name
      )
    )
    await wrapper.get('#event-name').setValue('回帰確認の日程調整')
    await wrapper.get('#deadline').setValue('2026-09-18')
    await chooseTimeRange(wrapper, '10:00', '11:00')
    await chooseDates(wrapper, ['2026-09-20', '2026-09-21'])
    await clickButton(wrapper, '日程調整を作成')

    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe('DraftEventDetail')
    )
    const created = requests.filter(
      (item) => item.method === 'POST' && item.path === '/api/draft-events'
    )
    expect(created).toHaveLength(1)
    expect(created[0].body).toEqual({
      name: '回帰確認の日程調整',
      deadline: '2026-09-18T23:59:59+09:00',
      open: true,
      admins: [context.state.currentUserId],
      invitees: [],
      candidateSlots: [
        {
          timeStart: '2026-09-20T10:00:00+09:00',
          timeEnd: '2026-09-20T10:30:00+09:00'
        },
        {
          timeStart: '2026-09-20T10:30:00+09:00',
          timeEnd: '2026-09-20T11:00:00+09:00'
        },
        {
          timeStart: '2026-09-21T10:00:00+09:00',
          timeEnd: '2026-09-21T10:30:00+09:00'
        },
        {
          timeStart: '2026-09-21T10:30:00+09:00',
          timeEnd: '2026-09-21T11:00:00+09:00'
        }
      ],
      tags: []
    })
  })
})

const { default: DraftEventDetail } =
  await import('/@/pages/DraftEventDetail.vue')
const { default: DraftEventManage } =
  await import('/@/pages/DraftEventManage.vue')
const { default: EditDraftEvent } = await import('/@/pages/EditDraftEvent.vue')
const { http, HttpResponse } = await import('msw')
const { mockApiUrl } = await import('/@/mocks/http')
const {
  buildCandidateSlots,
  excludeExistingSlots,
  existingDates,
  existingTimeRange
} = await import('/@/features/draft-event/forms/draftEventForm')

const now = () => Date.parse(environment.context.options.now)
const findDraft = (
  predicate: (
    draft: (typeof context.state.draftEvents)[number],
    isAdmin: boolean
  ) => boolean
) =>
  context.state.draftEvents.find((draft) =>
    predicate(draft, draft.admins.includes(context.state.currentUserId))
  )!
const editable = () =>
  findDraft(
    (draft, isAdmin) =>
      isAdmin && draft.status === 'open' && Date.parse(draft.deadline) > now()
  )
const nonAdminOpen = () =>
  findDraft(
    (draft, isAdmin) =>
      !isAdmin && draft.status === 'open' && Date.parse(draft.deadline) > now()
  )
const adminWithStatus = (status: 'closed' | 'confirmed') =>
  findDraft((draft, isAdmin) => isAdmin && draft.status === status)

const editLink = (wrapper: VueWrapper) =>
  wrapper.findAll('a').find((link) => link.text() === '編集')

const patches = (requests: ReturnType<typeof recordRequests>) =>
  requests.filter((item) => item.method === 'PATCH')

describe('edit entry points (P1)', () => {
  it('shows the edit link on detail and manage only for an editable admin draft', async () => {
    const draft = editable()
    const { wrapper: detail } = await mountPage(
      DraftEventDetail,
      `/draft-events/${draft.draftEventId}`
    )
    await vi.waitFor(() => expect(editLink(detail)).toBeDefined())
    expect(editLink(detail)!.attributes('href')).toBe(
      `/draft-events/${draft.draftEventId}/edit`
    )
    detail.unmount()

    const { wrapper: manage } = await mountPage(
      DraftEventManage,
      `/draft-events/${draft.draftEventId}/manage`
    )
    await vi.waitFor(() => expect(editLink(manage)).toBeDefined())
    expect(editLink(manage)!.attributes('href')).toBe(
      `/draft-events/${draft.draftEventId}/edit?from=manage`
    )
  })

  it.each([
    ['a non-admin', nonAdminOpen],
    ['a closed draft', () => adminWithStatus('closed')],
    ['a confirmed draft', () => adminWithStatus('confirmed')]
  ] as const)('hides the edit link for %s', async (_, pick) => {
    const draft = pick()
    const { wrapper } = await mountPage(
      DraftEventDetail,
      `/draft-events/${draft.draftEventId}`
    )
    await vi.waitFor(() => expect(wrapper.text()).toContain(draft.name))
    await vi.waitFor(() => expect(wrapper.text()).not.toContain('読み込み中'))
    expect(editLink(wrapper)).toBeUndefined()
  })

  it.each(['closed', 'confirmed'] as const)(
    'hides the edit link on manage for a %s draft',
    async (status) => {
      const draft = adminWithStatus(status)
      const { wrapper } = await mountPage(
        DraftEventManage,
        `/draft-events/${draft.draftEventId}/manage`
      )
      await vi.waitFor(() => expect(wrapper.text()).toContain('基本情報'))
      expect(wrapper.text()).toContain(draft.name)
      expect(editLink(wrapper)).toBeUndefined()
    }
  )
})

describe('edit page guards (P2)', () => {
  it.each([
    ['a non-admin', () => nonAdminOpen().draftEventId, '管理者のみ'],
    [
      'a closed draft',
      () => adminWithStatus('closed').draftEventId,
      '編集できません'
    ],
    [
      'a confirmed draft',
      () => adminWithStatus('confirmed').draftEventId,
      '編集できません'
    ],
    ['a missing draft', () => 'missing', '見つかりません']
  ] as const)(
    'shows guidance without a form for %s',
    async (_, pickId, message) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const requests = recordRequests()
      const { wrapper } = await mountPage(
        EditDraftEvent,
        `/draft-events/${pickId()}/edit`
      )
      await vi.waitFor(() => expect(wrapper.text()).toContain(message))
      expect(wrapper.find('#event-name').exists()).toBe(false)
      expect(patches(requests)).toHaveLength(0)
    }
  )
})

const openEditor = async (path: string) => {
  const requests = recordRequests()
  const mounted = await mountPage(EditDraftEvent, path)
  await vi.waitFor(() =>
    expect(mounted.wrapper.find('#event-name').exists()).toBe(true)
  )
  return { ...mounted, requests }
}

describe('editing a draft (P3, P4, P5)', () => {
  it('prefills current values, locks existing dates and the time range, and sends only changes and new slots', async () => {
    const draft = editable()
    const before = structuredClone(draft)
    const answersBefore = structuredClone(
      context.state.availabilities.filter(
        (answer) => answer.draftEventId === draft.draftEventId
      )
    )
    const { wrapper, router, requests } = await openEditor(
      `/draft-events/${draft.draftEventId}/edit`
    )
    expect(wrapper.get('#event-name').element.value).toBe(draft.name)
    const picker = wrapper.findComponent(MultiDatePicker)
    expect(picker.props('lockedDates')).toEqual(
      existingDates(draft.candidateSlots)
    )
    expect(picker.findAll('[data-locked]')).toHaveLength(
      existingDates(draft.candidateSlots).length
    )

    const range = existingTimeRange(draft.candidateSlots)!
    expect(wrapper.find('select[aria-label="開始"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="fixed-time-range"]').text()).toContain(
      `${range.timeStart}〜${range.timeEnd}`
    )

    const lastDate = draft.candidateSlots
      .map((slot) => slot.timeStart.slice(0, 10))
      .sort()
      .at(-1)!
    const newDate = new Date(Date.parse(`${lastDate}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10)
    const requested = buildCandidateSlots(
      [lastDate, newDate],
      range.timeStart,
      range.timeEnd
    )
    const expectedSlots = excludeExistingSlots(requested, draft.candidateSlots)
    expect(expectedSlots.length).toBeGreaterThan(0)
    expect(expectedSlots.length).toBeLessThan(requested.length)

    await wrapper.get('#event-name').setValue('名前を変えた日程調整')
    await chooseDates(wrapper, [lastDate, newDate])
    await clickButton(wrapper, '変更を保存')

    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe('DraftEventDetail')
    )
    expect(patches(requests)).toHaveLength(1)
    expect(patches(requests)[0].body).toEqual({
      name: '名前を変えた日程調整',
      additionalCandidateSlots: expectedSlots
    })
    const saved = context.state.draftEvents.find(
      (item) => item.draftEventId === draft.draftEventId
    )!
    expect(saved.deadline).toBe(before.deadline)
    expect(saved.candidateSlots.slice(0, before.candidateSlots.length)).toEqual(
      before.candidateSlots
    )
    expect(
      context.state.availabilities.filter(
        (answer) => answer.draftEventId === draft.draftEventId
      )
    ).toEqual(answersBefore)
  })

  // 足す操作と外す操作を1回の保存に混ぜると，足した分だけが送られない不具合を見逃すため分ける．
  it.each(['adding', 'removing'] as const)(
    'sends and saves the other fields changed on the page, %s an invitee',
    async (operation) => {
      const draft = editable()
      const [first, second, added] = context.state.users.map(
        (user) => user.userId
      )
      draft.invitees = [first, second]
      const before = structuredClone(draft)
      const { wrapper, router, requests } = await openEditor(
        `/draft-events/${draft.draftEventId}/edit`
      )
      await wrapper.get('#event-desc').setValue('変えた概要')
      await wrapper.get('#deadline').setValue('2026-12-24')
      await wrapper.get('#open-flag').setValue(!before.open)
      if (operation === 'adding') {
        wrapper
          .findAllComponents(SelectMenu)
          .find((menu) => menu.props('label') === 'ユーザーを追加')!
          .vm.$emit('select', { id: added, name: '' })
        await wrapper.vm.$nextTick()
      } else {
        await wrapper.findAll('.rounded-full button').at(-1)!.trigger('click')
      }
      await clickButton(wrapper, '変更を保存')

      await vi.waitFor(() =>
        expect(router.currentRoute.value.name).toBe('DraftEventDetail')
      )
      const changes = {
        description: '変えた概要',
        deadline: '2026-12-24T23:59:59+09:00',
        open: !before.open,
        invitees: operation === 'adding' ? [first, second, added] : [first]
      }
      expect(patches(requests).map((item) => item.body)).toEqual([changes])
      expect(
        context.state.draftEvents.find(
          (item) => item.draftEventId === draft.draftEventId
        )
      ).toEqual({ ...before, ...changes, updatedAt: expect.any(String) })
    }
  )

  it('returns to the manage page when opened from it', async () => {
    const draft = editable()
    const { wrapper, router } = await openEditor(
      `/draft-events/${draft.draftEventId}/edit?from=manage`
    )
    await wrapper.get('#event-name').setValue('管理画面から編集')
    await clickButton(wrapper, '変更を保存')
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe('DraftEventManage')
    )
  })

  it('does not send a request when nothing changed', async () => {
    const draft = editable()
    const { wrapper, router, requests } = await openEditor(
      `/draft-events/${draft.draftEventId}/edit?from=unknown`
    )
    await clickButton(wrapper, '変更を保存')
    await vi.waitFor(() => expect(wrapper.text()).toContain('変更がありません'))
    expect(patches(requests)).toHaveLength(0)
    expect(router.currentRoute.value.name).toBe('EditDraftEvent')
  })

  it.each([400, 403, 500])(
    'stays on the page with the input kept when the update fails with %i',
    async (status) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      environment.server.use(
        http.patch(mockApiUrl('/draft-events/:id'), () =>
          HttpResponse.json({ message: `失敗${status}` }, { status })
        )
      )
      const draft = editable()
      const { wrapper, router } = await openEditor(
        `/draft-events/${draft.draftEventId}/edit`
      )
      await wrapper.get('#event-name').setValue('保存できない名前')
      await clickButton(wrapper, '変更を保存')
      await vi.waitFor(() =>
        expect(wrapper.text()).toContain(`保存に失敗しました: 失敗${status}`)
      )
      expect(router.currentRoute.value.name).toBe('EditDraftEvent')
      expect(wrapper.get('#event-name').element.value).toBe('保存できない名前')
      expect(
        context.state.draftEvents.find(
          (item) => item.draftEventId === draft.draftEventId
        )!.name
      ).toBe(draft.name)
    }
  )
})

describe('mock reset after PATCH (P8)', () => {
  it('restores the original draft on reset', async () => {
    const draft = editable()
    const originalName = draft.name
    const response = await fetch(
      mockApiUrl(`/draft-events/${draft.draftEventId}`),
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'リセットで戻る' })
      }
    )
    expect(response.status).toBe(200)
    environment.reset({ scenario: 'default' })
    expect(
      context.state.draftEvents.find(
        (item) => item.draftEventId === draft.draftEventId
      )?.name
    ).toBe(originalName)
  })
})
