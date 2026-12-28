<script lang="ts" setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import DraftEventForm from '/@/features/draft-event/components/DraftEventForm.vue'
import { useMe } from '/@/features/user/composables/useMe'
import { useDraftEvents } from '/@/features/draft-event/composables/useDraftEvents'
import {
  emptyDraftEventFormValues,
  toCreateRequest,
  validateDraftEventForm,
  type DraftEventFormErrors
} from '/@/features/draft-event/forms/draftEventForm'

const router = useRouter()
const { me } = useMe()
const { createDraftEvent, isLoading: isSubmitting } = useDraftEvents()

const statusMessage = ref('')
const isError = ref(false)
const errors = ref<DraftEventFormErrors>({})
const form = ref(emptyDraftEventFormValues())

watch(
  () => me.value?.userId,
  (userId) => {
    if (userId && !form.value.admins.includes(userId))
      form.value.admins.push(userId)
  },
  { immediate: true }
)

const onSubmit = async () => {
  errors.value = validateDraftEventForm(form.value, 'create')
  if (Object.keys(errors.value).length > 0) {
    statusMessage.value = '入力内容を確認してください'
    isError.value = true
    return
  }

  statusMessage.value = '作成中...'
  isError.value = false

  try {
    const result = await createDraftEvent(toCreateRequest(form.value))
    statusMessage.value = '作成しました'
    router.push(`/draft-events/${result.draftEventId}`)
  } catch (e) {
    statusMessage.value = 'エラーが発生しました'
    isError.value = true
    console.error(e)
  }
}
</script>

<template>
  <div class="grid mx-auto my-8 max-w-3xl gap-8 p-4">
    <h2 h2>日程調整を作成する</h2>
    <DraftEventForm
      v-model="form"
      mode="create"
      submit-label="日程調整を作成"
      :errors="errors"
      :submitting="isSubmitting"
      :status-message="statusMessage"
      :is-error="isError"
      @submit="onSubmit"
    />
  </div>
</template>
