<script setup lang="ts">
import { computed, ref } from "vue";
import { ElRadioButton, ElRadioGroup } from "element-plus";
import type { AdminLocale } from "../i18n";

const props = withDefaults(defineProps<{
  label: string;
  zh: string;
  en: string;
  vi: string;
  placeholder?: Partial<Record<AdminLocale, string>>;
  required?: boolean;
  multiline?: boolean;
  maxLength?: number;
  showWordLimit?: boolean;
}>(), {
  placeholder: () => ({}),
  required: false,
  multiline: false,
  maxLength: undefined,
  showWordLimit: false,
});

const emit = defineEmits<{
  "update:zh": [value: string];
  "update:en": [value: string];
  "update:vi": [value: string];
}>();

const activeLocale = ref<AdminLocale>("zh");
const value = computed(() => props[activeLocale.value]);
const currentPlaceholder = computed(() => props.placeholder[activeLocale.value] ?? "");

function updateValue(next: string) {
	switch (activeLocale.value) {
	case "zh":
		emit("update:zh", next);
		break;
	case "en":
		emit("update:en", next);
		break;
	case "vi":
		emit("update:vi", next);
		break;
	}
}
</script>

<template>
  <el-form-item :required="required" class="localized-field">
    <template #label>
      <div class="localized-field-label">
        <span>{{ label }}</span>
        <el-radio-group v-model="activeLocale" size="small" class="localized-field-tabs">
          <el-radio-button value="zh">中文</el-radio-button>
          <el-radio-button value="en">English</el-radio-button>
          <el-radio-button value="vi">Tiếng Việt</el-radio-button>
        </el-radio-group>
      </div>
    </template>
    <el-input
      :model-value="value"
      :placeholder="currentPlaceholder"
      :type="multiline ? 'textarea' : 'text'"
      :rows="multiline ? 2 : undefined"
      :maxlength="maxLength"
      :show-word-limit="showWordLimit"
      @update:model-value="updateValue"
    />
  </el-form-item>
</template>
