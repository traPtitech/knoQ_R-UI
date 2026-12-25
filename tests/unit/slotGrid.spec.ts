// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SlotGrid from '/@/features/draft-event/components/SlotGrid.vue'
import type { ResponseCandidateSlot } from '/@/features/draft-event/types'

const slot = (
  slotId: string,
  date: string,
  start: string,
  end: string
): ResponseCandidateSlot => ({
  slotId,
  timeStart: `${date}T${start}:00+09:00`,
  timeEnd: `${date}T${end}:00+09:00`
})

const mountGrid = (slots: ResponseCandidateSlot[]) =>
  mount(SlotGrid, {
    props: { slots },
    global: { stubs: { UserIcon: true } }
  })

const cellButtons = (wrapper: ReturnType<typeof mountGrid>) =>
  wrapper.findAll('tbody button')

const rowLabels = (wrapper: ReturnType<typeof mountGrid>) =>
  wrapper
    .findAll('tbody tr')
    .map((row) => row.find('td').text().replace(/\s+/g, ''))

describe('SlotGrid', () => {
  it('keeps the uniform layout when every date has the same time range', () => {
    const wrapper = mountGrid([
      slot('a1', '2026-12-01', '14:00', '14:30'),
      slot('a2', '2026-12-01', '14:30', '15:00'),
      slot('b1', '2026-12-02', '14:00', '14:30'),
      slot('b2', '2026-12-02', '14:30', '15:00')
    ])
    expect(rowLabels(wrapper)).toEqual(['14:00〜14:30', '14:30〜15:00'])
    expect(wrapper.findAll('thead th')).toHaveLength(3)
    expect(cellButtons(wrapper)).toHaveLength(4)
    expect(wrapper.findAll('td[data-empty]')).toHaveLength(0)
  })

  it('shows every slot exactly once when dates have different time ranges (P7)', async () => {
    const slots = [
      slot('a1', '2026-12-12', '14:00', '14:30'),
      slot('a2', '2026-12-12', '14:30', '15:00'),
      slot('b1', '2026-12-13', '10:00', '10:30'),
      slot('b2', '2026-12-13', '10:30', '11:00'),
      slot('b3', '2026-12-13', '14:00', '14:30')
    ]
    const wrapper = mountGrid(slots)
    expect(rowLabels(wrapper)).toEqual([
      '10:00〜10:30',
      '10:30〜11:00',
      '14:00〜14:30',
      '14:30〜15:00'
    ])
    expect(cellButtons(wrapper)).toHaveLength(slots.length)
    // 候補のない時刻のセルは，回答0件の候補と見分けられるよう塗り分ける
    expect(wrapper.findAll('td[data-empty]')).toHaveLength(4 * 2 - slots.length)
    for (const button of cellButtons(wrapper)) {
      await button.trigger('mousedown')
      await button.trigger('mouseup')
    }
    expect(
      [
        ...(wrapper.emitted('update:modelValue')?.at(-1)?.[0] as string[])
      ].sort()
    ).toEqual(slots.map((item) => item.slotId).sort())
  })

  it('renders no rows for no slots and a single column for one date', () => {
    expect(cellButtons(mountGrid([]))).toHaveLength(0)
    const single = mountGrid([slot('a1', '2026-12-01', '09:00', '09:30')])
    expect(rowLabels(single)).toEqual(['09:00〜09:30'])
    expect(cellButtons(single)).toHaveLength(1)
  })
})
