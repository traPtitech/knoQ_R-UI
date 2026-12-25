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
