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
  activeLocale?: AdminLocale;
  showLocaleTabs?: boolean;
}>(), {
  placeholder: () => ({}),
  required: false,
  multiline: false,
  maxLength: undefined,
  showWordLimit: false,
  activeLocale: undefined,
  showLocaleTabs: true,
});

const emit = defineEmits<{
  "update:zh": [value: string];
  "update:en": [value: string];
  "update:vi": [value: string];
}>();

const localLocale = ref<AdminLocale>("zh");
const currentLocale = computed(() => props.activeLocale ?? localLocale.value);
const value = computed(() => props[currentLocale.value]);
const currentPlaceholder = computed(() => props.placeholder[currentLocale.value] ?? "");

function updateValue(next: string) {
	switch (currentLocale.value) {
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
        <el-radio-group v-if="showLocaleTabs" v-model="localLocale" size="small" class="localized-field-tabs">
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
