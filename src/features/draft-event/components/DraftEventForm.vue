<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import InputField from '/@/components/UI/Form/InputField.vue'
import TextareaField from '/@/components/UI/Form/TextareaField.vue'
import MultiDatePicker from '/@/components/UI/Form/MultiDatePicker.vue'
import WeekdayPicker from '/@/components/UI/Form/WeekdayPicker.vue'
import TimeSelector from '/@/components/UI/Form/TimeSelector.vue'
import PrimaryButton from '/@/components/UI/Button/PrimaryButton.vue'
import SelectMenu from '/@/components/UI/SelectMenu.vue'
import UserIcon from '/@/components/UI/UserIcon.vue'
import { useGroups } from '/@/features/group/composables/useGroups'
import { useUsers } from '/@/features/user/composables/useUsers'
import {
  existingDates,
  existingTimeRange,
  type DraftEventFormErrors,
  type DraftEventFormMode,
  type DraftEventFormValues
} from '/@/features/draft-event/forms/draftEventForm'
import type { ResponseCandidateSlot } from '/@/features/draft-event/types'

const props = withDefaults(
  defineProps<{
    mode: DraftEventFormMode
    submitLabel: string
    errors?: DraftEventFormErrors
    existingSlots?: ResponseCandidateSlot[]
    submitting?: boolean
    statusMessage?: string
    isError?: boolean
  }>(),
  {
    errors: () => ({}),
    existingSlots: () => [],
    submitting: false,
    statusMessage: '',
    isError: false
  }
)

const emit = defineEmits<{ (e: 'submit'): void }>()

const form = defineModel<DraftEventFormValues>({ required: true })

const { groups, getGroups, groupSelectItems } = useGroups()
const { users, getUserSelectItems } = useUsers()

const isLoading = ref(true)
const loadError = ref('')

onMounted(async () => {
  try {
    await getGroups()
  } catch (e) {
    console.error(e)
    loadError.value = 'データの読み込みに失敗しました'
  } finally {
    isLoading.value = false
  }
})

const isEdit = computed(() => props.mode === 'edit')

const adminItems = getUserSelectItems(computed(() => form.value.admins))
const inviteeItems = getUserSelectItems(computed(() => form.value.invitees))

const userName = (userId: string) =>
  users.value?.find((u) => u.userId === userId)?.name

const addAdmin = (item: { id: string; name: string }) => {
  if (!form.value.admins.includes(item.id)) {
    form.value.admins.push(item.id)
  }
}

const removeAdmin = (userId: string) => {
  form.value.admins = form.value.admins.filter((id) => id !== userId)
}

const addInvitee = (item: { id: string; name: string }) => {
  if (!form.value.invitees.includes(item.id)) {
    form.value.invitees.push(item.id)
  }
}

const removeInvitee = (userId: string) => {
  form.value.invitees = form.value.invitees.filter((id) => id !== userId)
}

// グループのメンバーを一括追加
// TODO: knoQのグループという概念はなくしていきたいので，traQのグループを取得できないか考える
const addGroupMembers = (item: { id: string; name: string }) => {
  const members = groups.value.find((g) => g.groupId === item.id)?.members ?? []
  members
    .filter((id) => !form.value.invitees.includes(id))
    .forEach((id) => form.value.invitees.push(id))
}

const fixedTimeRange = computed(() =>
  isEdit.value ? existingTimeRange(props.existingSlots) : null
)

const lockedDates = computed(() =>
  isEdit.value ? existingDates(props.existingSlots) : []
)
</script>

<template>
  <div
    v-if="isLoading"
    class="mx-auto my-16 max-w-3xl p-4 text-center text-text-secondary"
  >
    読み込み中...
  </div>
  <div v-else class="grid gap-8">
    <p v-if="loadError" role="alert" class="text-sm text-status-error">
      {{ loadError }}
    </p>

    <div grid gap-6 card>
      <h3 h3>基本情報</h3>
      <div grid gap-1>
        <InputField
          id="event-name"
          v-model="form.name"
          label="イベント名"
          placeholder="第n回進捗会"
          :error="!!errors.name"
        />
        <p v-if="errors.name" class="text-xs text-status-error">
          {{ errors.name }}
        </p>
      </div>

      <TextareaField
        id="event-desc"
        v-model="form.description"
        label="イベント概要"
        rows="3"
      />

      <div grid gap-1>
        <InputField
          id="deadline"
          v-model="form.deadline"
          label="締切日"
          type="date"
          :error="!!errors.deadline"
        />
        <p v-if="errors.deadline" class="text-xs text-status-error">
          {{ errors.deadline }}
        </p>
      </div>

      <label for="open-flag" class="flex cursor-pointer items-center gap-2">
        <input
          id="open-flag"
          v-model="form.open"
          type="checkbox"
          class="h-4 w-4"
        />
        <span class="text-sm">誰でも参加可能にする </span>
      </label>
    </div>

    <div grid gap-6 card>
      <h3 h3>候補日時</h3>

      <p v-if="isEdit" class="text-sm text-text-secondary">
        登録済みの候補日は変更・削除できません。候補日の追加だけができます。
      </p>

      <p v-if="fixedTimeRange" class="text-sm" data-testid="fixed-time-range">
        <span class="text-text-secondary">時間枠:</span>
        {{ fixedTimeRange.timeStart }}〜{{ fixedTimeRange.timeEnd }}
      </p>

      <div v-else grid gap-4>
        <h5 h5>時間枠</h5>
        <div class="flex items-center gap-4">
          <TimeSelector v-model="form.timeStart" label="開始" />
          <span class="mt-5 text-text-secondary">〜</span>
          <TimeSelector
            v-model="form.timeEnd"
            label="終了"
            :min-time="form.timeStart"
          />
        </div>
        <p v-if="errors.timeRange" class="text-xs text-status-error">
          {{ errors.timeRange }}
        </p>
      </div>

      <div v-if="!isEdit" grid gap-2>
        <h5 h5>候補日の指定方法</h5>
        <div class="flex gap-2">
          <!-- TODO: このボタンはコンポーネント化する？ -->
          <button
            type="button"
            class="flex-1 border rounded-lg px-4 py-2 text-sm font-medium transition-all"
            :class="
              form.dateSelectionMode === 'calendar'
                ? 'border-surface-accent-primary bg-surface-accent-primary/10 text-surface-accent-primary'
                : 'border-border-secondary bg-surface-primary text-text-secondary hover:bg-surface-secondary'
            "
            @click="form.dateSelectionMode = 'calendar'"
          >
            <span i-mdi:calendar class="mr-1 inline-block align-middle" />
            日付で選択
          </button>
          <button
            type="button"
            class="flex-1 border rounded-lg px-4 py-2 text-sm font-medium transition-all"
            :class="
              form.dateSelectionMode === 'weekday'
                ? 'border-surface-accent-primary bg-surface-accent-primary/10 text-surface-accent-primary'
                : 'border-border-secondary bg-surface-primary text-text-secondary hover:bg-surface-secondary'
            "
            @click="form.dateSelectionMode = 'weekday'"
          >
            <span i-mdi:calendar-week class="mr-1 inline-block align-middle" />
            曜日で指定
          </button>
        </div>
      </div>

      <div v-if="isEdit || form.dateSelectionMode === 'calendar'" grid gap-1>
        <MultiDatePicker
          v-model="form.candidateDates"
          label="候補日"
          :locked-dates="lockedDates"
        />
        <p v-if="errors.candidateDates" class="text-xs text-status-error">
          {{ errors.candidateDates }}
        </p>
      </div>
      <div v-else grid gap-1>
        <WeekdayPicker v-model="form.selectedWeekdays" label="候補曜日" />
        <p v-if="errors.candidateDates" class="text-xs text-status-error">
          {{ errors.candidateDates }}
        </p>
      </div>
    </div>

    <div v-if="!isEdit" grid gap-6 card>
      <h3 h3>管理者</h3>
      <div grid gap-4>
        <div v-if="form.admins.length > 0" class="flex flex-wrap gap-2">
          <div
            v-for="adminId in form.admins"
            :key="adminId"
            class="flex items-center gap-2 border border-border-secondary rounded-full bg-surface-secondary px-3 py-1"
          >
            <UserIcon :user-id="userName(adminId) || ''" class="h-6 w-6" />
            <span class="text-sm">{{ userName(adminId) || '' }}</span>
            <button
              class="bg-transparent text-text-secondary transition-colors hover:text-status-error"
              @click="removeAdmin(adminId)"
            >
              <span i-mdi:close class="block" />
            </button>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <SelectMenu
            label="管理者を追加"
            :items="adminItems"
            @select="addAdmin"
          />
        </div>
        <p v-if="errors.admins" class="text-xs text-status-error">
          {{ errors.admins }}
        </p>
      </div>
    </div>

    <div grid gap-6 card>
      <h3 h3>招待者</h3>
      <div grid gap-4>
        <div v-if="form.invitees.length > 0" class="flex flex-wrap gap-2">
          <div
            v-for="inviteeId in form.invitees"
            :key="inviteeId"
            class="flex items-center gap-2 border border-border-secondary rounded-full bg-surface-secondary px-3 py-1"
          >
            <UserIcon
              :user-id="userName(inviteeId) || inviteeId"
              class="h-6 w-6"
            />
            <span class="text-sm">{{ userName(inviteeId) || inviteeId }}</span>
            <button
              class="bg-transparent text-text-secondary transition-colors hover:text-status-error"
              @click="removeInvitee(inviteeId)"
            >
              <span i-mdi:close class="block" />
            </button>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <p
            v-if="form.invitees.length === 0"
            class="text-sm text-text-secondary"
          >
            招待者が選択されていません
          </p>
          <SelectMenu
            label="ユーザーを追加"
            :items="inviteeItems"
            @select="addInvitee"
          />
          <SelectMenu
            label="グループから追加"
            :items="groupSelectItems"
            @select="addGroupMembers"
          />
        </div>
      </div>
    </div>

    <div class="flex items-center gap-4">
      <slot name="actions" />
      <PrimaryButton :disabled="submitting" @click="emit('submit')">
        {{ submitLabel }}
      </PrimaryButton>
      <span
        v-if="statusMessage"
        :class="isError ? 'text-status-error' : 'text-status-success'"
        class="text-sm font-bold"
      >
        {{ statusMessage }}
      </span>
    </div>
  </div>
</template>
