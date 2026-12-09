<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { Refresh, Search } from "@element-plus/icons-vue";
import { api, type Product, type Review } from "../api";
import { locale } from "../i18n";

const router = useRouter();
const loading = ref(true);
const reviews = ref<Review[]>([]);
const products = ref<Product[]>([]);
const keyword = ref("");
const ratingFilter = ref<number | "">("");
const page = ref(1);
const pageSize = ref(10);

watch([keyword, ratingFilter, pageSize], () => {
  page.value = 1;
});

const productMap = computed(() => {
  const map = new Map<string, Product>();
  for (const p of products.value) map.set(p.id, p);
  return map;
});

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return reviews.value.filter((r) => {
    if (ratingFilter.value !== "" && r.rating !== ratingFilter.value) return false;
    if (!q) return true;
    const pname = productMap.value.get(r.productId)?.name.toLowerCase() ?? "";
    return (
      r.author.toLowerCase().includes(q) ||
      r.content.toLowerCase().includes(q) ||
      r.productId.toLowerCase().includes(q) ||
      pname.includes(q)
    );
  });
});

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filtered.value.slice(start, start + pageSize.value);
});

const avgRating = computed(() => {
  if (reviews.value.length === 0) return "—";
  const sum = reviews.value.reduce((acc, r) => acc + r.rating, 0);
  return (sum / reviews.value.length).toFixed(1);
});

const fiveStarRate = computed(() => {
  if (reviews.value.length === 0) return "—";
  const count = reviews.value.filter((r) => r.rating === 5).length;
  return `${Math.round((count / reviews.value.length) * 100)}%`;
});

async function load() {
  loading.value = true;
  try {
    const [revList, prodList] = await Promise.all([api.reviews(), api.products()]);
    reviews.value = revList;
    products.value = prodList;
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : "加载评价失败");
  } finally {
    loading.value = false;
  }
}

async function remove(id: number) {
  try {
    await api.deleteReview(id);
    reviews.value = reviews.value.filter((r) => r.id !== id);
    ElMessage.success(locale.value === "en" ? "Review deleted" : "已删除评价");
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : "删除失败");
  }
}

onMounted(load);
</script>

<template>
  <el-row :gutter="16" style="margin-bottom: 16px">
    <el-col :span="8">
      <el-card shadow="never">
        <el-statistic :title="locale === 'en' ? 'Total Reviews' : '顾客评价总数'" :value="reviews.length" />
      </el-card>
    </el-col>
    <el-col :span="8">
      <el-card shadow="never">
        <div class="el-statistic">
          <div class="el-statistic__head">{{ locale === "en" ? "Average Rating" : "平均评分" }}</div>
          <div class="el-statistic__content">{{ avgRating }}</div>
        </div>
      </el-card>
    </el-col>
    <el-col :span="8">
      <el-card shadow="never">
        <div class="el-statistic">
          <div class="el-statistic__head">{{ locale === "en" ? "5-Star Rate" : "五星好评率" }}</div>
          <div class="el-statistic__content">{{ fiveStarRate }}</div>
        </div>
      </el-card>
    </el-col>
  </el-row>

  <el-card shadow="never">
    <div style="display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap">
      <el-input
        v-model="keyword"
        :placeholder="locale === 'en' ? 'Search author, content, or product...' : '搜索顾客、评价内容或商品...'"
        :prefix-icon="Search"
        clearable
        style="width: 280px"
      />
      <el-select
        v-model="ratingFilter"
        :placeholder="locale === 'en' ? 'All ratings' : '全部星级'"
        clearable
        style="width: 140px"
      >
        <el-option v-for="n in [5, 4, 3, 2, 1]" :key="n" :label="`${n} ★`" :value="n" />
      </el-select>
      <el-button :icon="Refresh" @click="load">{{ locale === "en" ? "Refresh" : "刷新" }}</el-button>
    </div>

    <el-table v-loading="loading" :data="paged" stripe style="width: 100%">
      <el-table-column prop="id" label="ID" width="76" />
      <el-table-column :label="locale === 'en' ? 'Product' : '商品'" min-width="170">
        <template #default="{ row }">
          <el-link type="primary" @click="router.push(`/products/${row.productId}`)">
            {{ productMap.get(row.productId)?.name || `#${row.productId}` }}
          </el-link>
        </template>
      </el-table-column>
      <el-table-column prop="author" :label="locale === 'en' ? 'Customer' : '顾客'" width="120" />
      <el-table-column :label="locale === 'en' ? 'Rating' : '评分'" width="150">
        <template #default="{ row }">
          <el-rate :model-value="row.rating" disabled size="small" />
        </template>
      </el-table-column>
      <el-table-column prop="content" :label="locale === 'en' ? 'Review' : '评价内容'" min-width="260" />
      <el-table-column prop="createdAt" :label="locale === 'en' ? 'Date' : '日期'" width="120" />
      <el-table-column :label="locale === 'en' ? 'Actions' : '操作'" width="100" fixed="right">
        <template #default="{ row }">
          <el-popconfirm
            :title="locale === 'en' ? 'Delete this review?' : '确认删除这条评价？'"
            @confirm="remove(row.id)"
          >
            <template #reference>
              <el-button link type="danger" size="small">
                {{ locale === "en" ? "Delete" : "删除" }}
              </el-button>
            </template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>

    <div class="table-pagination">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50]"
        :total="filtered.length"
        layout="total, sizes, prev, pager, next"
        background
      />
    </div>
  </el-card>
</template>
