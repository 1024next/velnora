<script setup lang="ts">
import { ElButton } from "element-plus";
import { Refresh } from "@element-plus/icons-vue";
import { L } from "../i18n";

withDefaults(defineProps<{ refresh?: () => void; loading?: boolean; refreshLabel?: string }>(), {
  loading: false,
});
</script>

<template>
  <div class="page-toolbar">
    <div class="page-toolbar-main"><slot /></div>
    <div v-if="$slots.actions || refresh" class="page-toolbar-actions">
      <slot name="actions" />
      <el-button v-if="refresh" :icon="Refresh" :loading="loading" @click="refresh">
        {{ refreshLabel || L("刷新", "Refresh") }}
      </el-button>
    </div>
  </div>
</template>

<style scoped>
.page-toolbar-main { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-width: 0; }
.page-toolbar-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
</style>
