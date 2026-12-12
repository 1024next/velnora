<script setup lang="ts">
import { computed } from "vue";
import { ElPagination } from "element-plus";

const props = withDefaults(defineProps<{
  currentPage: number;
  pageSize: number;
  total: number;
  pageSizes?: number[];
}>(), {
  pageSizes: () => [10, 20, 50],
});
const emit = defineEmits<{
  "update:currentPage": [value: number];
  "update:pageSize": [value: number];
}>();
const currentPageModel = computed({
  get: () => props.currentPage,
  set: (value: number) => emit("update:currentPage", value),
});
const pageSizeModel = computed({
  get: () => props.pageSize,
  set: (value: number) => emit("update:pageSize", value),
});
</script>

<template>
  <div class="table-pagination">
    <el-pagination
      v-model:current-page="currentPageModel"
      v-model:page-size="pageSizeModel"
      :page-sizes="pageSizes"
      :total="total"
      layout="total, sizes, prev, pager, next"
      background
    />
  </div>
</template>
