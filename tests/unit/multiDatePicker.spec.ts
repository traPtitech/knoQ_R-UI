// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MultiDatePicker from '/@/components/UI/Form/MultiDatePicker.vue'

const dayButton = (wrapper: ReturnType<typeof mount>, day: string) =>
  wrapper
    .findAll('.grid-cols-7 button')
    .find(
      (button) =>
        button.text() === day &&
        !button.classes().join(' ').includes('text-text-secondary/40')
    )!

describe('MultiDatePicker locked dates', () => {
  it('shows locked dates as selected and does not let them be toggled', async () => {
    const wrapper = mount(MultiDatePicker, {
      props: {
        modelValue: [],
        lockedDates: ['2099-12-01'],
        'onUpdate:modelValue': (value: string[]) =>
          wrapper.setProps({ modelValue: value })
      }
    })
    expect(wrapper.text()).toContain('2099年12月')
    const locked = dayButton(wrapper, '1')
    expect(locked.attributes('disabled')).toBeDefined()
    expect(locked.attributes('aria-pressed')).toBe('true')

    await locked.trigger('click')
    expect(wrapper.props('modelValue')).toEqual([])

    await dayButton(wrapper, '2').trigger('click')
    expect(wrapper.props('modelValue')).toEqual(['2099-12-02'])
    expect(wrapper.findAll('[data-locked]')).toHaveLength(1)
  })
})
