<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import DraftEventForm from '/@/features/draft-event/components/DraftEventForm.vue'
import { useDraftEvents } from '/@/features/draft-event/composables/useDraftEvents'
import { draftEditBlockReason } from '/@/features/draft-event/permissions'
import {
  emptyDraftEventFormValues,
  toEditFormValues,
  toUpdateRequest,
  validateDraftEventForm,
  type DraftEventFormErrors
} from '/@/features/draft-event/forms/draftEventForm'
import { useMe } from '/@/features/user/composables/useMe'

const route = useRoute()
const router = useRouter()
const { currentDraftEvent, getDraftEvent, updateDraftEvent, error } =
  useDraftEvents()
const { me, isValidating: meLoading } = useMe()

const draftEventId = route.params.id as string

// router.back() は URL を直接開いたときに意図しない画面へ戻るため，戻り先を明示する．
const backTo = computed(() => ({
  name: route.query.from === 'manage' ? 'DraftEventManage' : 'DraftEventDetail',
  params: { id: draftEventId }
}))

const draftLoaded = ref(false)
const loadFailed = ref(false)
const initialValues = ref(emptyDraftEventFormValues())
const form = ref(emptyDraftEventFormValues())
const errors = ref<DraftEventFormErrors>({})
const isSubmitting = ref(false)
const statusMessage = ref('')
const isError = ref(false)

onMounted(async () => {
  await getDraftEvent(draftEventId)
  loadFailed.value = !!error.value || !currentDraftEvent.value
  if (currentDraftEvent.value) {
    initialValues.value = toEditFormValues(currentDraftEvent.value)
    form.value = toEditFormValues(currentDraftEvent.value)
  }
  draftLoaded.value = true
})

const isLoading = computed(
  () => !draftLoaded.value || (!me.value && meLoading.value)
)

const blockReason = computed(() =>
  currentDraftEvent.value
    ? draftEditBlockReason(
        currentDraftEvent.value,
        me.value?.userId,
        Date.now()
      )
    : null
)

const onSubmit = async () => {
  const draft = currentDraftEvent.value
  if (!draft || isSubmitting.value) return

  errors.value = validateDraftEventForm(form.value, 'edit')
  if (Object.keys(errors.value).length > 0) {
    statusMessage.value = '入力内容を確認してください'
    isError.value = true
    return
  }

  const body = toUpdateRequest(
    initialValues.value,
    form.value,
    draft.candidateSlots
  )
  if (Object.keys(body).length === 0) {
    statusMessage.value = '変更がありません'
    isError.value = false
    return
  }

  isSubmitting.value = true
  statusMessage.value = '保存中...'
  isError.value = false
  try {
    await updateDraftEvent(draftEventId, body)
    await router.push(backTo.value)
  } catch (e) {
    statusMessage.value = `保存に失敗しました: ${e instanceof Error ? e.message : '通信に失敗しました'}`
    isError.value = true
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="grid mx-auto my-8 max-w-3xl gap-8 p-4">
    <div v-if="isLoading" class="text-center text-text-secondary">
      読み込み中...
    </div>
    <div
      v-else-if="loadFailed || !currentDraftEvent"
      role="alert"
      class="text-center text-status-error"
    >
      日程調整が見つかりません
    </div>
    <div
      v-else-if="blockReason === 'not-admin'"
      class="text-center text-text-secondary"
    >
      この画面は管理者のみ閲覧できます。
    </div>
    <div
      v-else-if="blockReason === 'not-editable'"
      class="grid justify-items-center gap-3 text-center text-text-secondary"
    >
      <p>締切を過ぎているか確定済みのため、この日程調整は編集できません。</p>
      <RouterLink
        :to="backTo"
        class="text-sm text-surface-accent-primary hover:underline"
      >
        戻る
      </RouterLink>
    </div>
    <template v-else>
      <div class="grid gap-1">
        <p class="text-xs text-text-secondary">日程調整の編集</p>
        <h2 h2>{{ currentDraftEvent.name }}</h2>
      </div>
      <DraftEventForm
        v-model="form"
        mode="edit"
        submit-label="変更を保存"
        :errors="errors"
        :existing-slots="currentDraftEvent.candidateSlots"
        :submitting="isSubmitting"
        :status-message="statusMessage"
        :is-error="isError"
        @submit="onSubmit"
      >
        <template #actions>
          <RouterLink
            :to="backTo"
            class="text-sm text-text-secondary hover:underline"
          >
            キャンセル
          </RouterLink>
        </template>
      </DraftEventForm>
    </template>
  </div>
</template>
