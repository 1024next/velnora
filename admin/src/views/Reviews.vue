<script setup lang="ts">
import AdminPagination from "../components/AdminPagination.vue";
import AdminPageToolbar from "../components/AdminPageToolbar.vue";
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElButton, ElCard, ElCol, ElInput, ElLink, ElMessage, ElOption, ElRow, ElSelect, ElStatistic, ElTable, ElTableColumn } from "element-plus";
import { Search } from "@element-plus/icons-vue";
import { api, type Product, type Review } from "../api";
import { L } from "../i18n";
import { reviewRatingFilters, type ReviewRatingFilter } from "../domain/reviews";

const router = useRouter();
const loading = ref(true);
const reviews = ref<Review[]>([]);
const products = ref<Product[]>([]);
const keyword = ref("");
const ratingFilter = ref<ReviewRatingFilter>("");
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
  const visible=reviews.value.filter(r=>r.status!=="hidden");if (visible.length === 0) return "—";
  const sum = visible.reduce((acc, r) => acc + r.rating, 0);
  return (sum / visible.length).toFixed(1);
});

const fiveStarRate = computed(() => {
  const visible=reviews.value.filter(r=>r.status!=="hidden");if (visible.length === 0) return "—";
  const count = visible.filter((r) => r.rating === 5).length;
  return `${Math.round((count / visible.length) * 100)}%`;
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

async function moderate(row:Review) {
  const next=row.status==="hidden"?"visible":"hidden";
  const prompt=window.prompt(next==="hidden"?L("请填写隐藏原因","Enter a reason for hiding this review"):L("请填写恢复原因","Enter a reason for restoring this review"),"");
  if(prompt===null)return;
  if(!prompt.trim()){ElMessage.warning(L("请填写处理原因","A reason is required"));return;}
  try { const updated=await api.moderateReview(row.id,next,prompt.trim());const index=reviews.value.findIndex(x=>x.id===row.id);if(index>=0)reviews.value[index]=updated;ElMessage.success(next==="hidden"?L("评价已隐藏","Review hidden"):L("评价已恢复","Review restored")); }
  catch(e){ElMessage.error(e instanceof Error?e.message:L("审核失败","Moderation failed"));}
}

onMounted(load);
</script>

<template>
  <el-row :gutter="16" style="margin-bottom: 16px">
    <el-col :span="8">
      <el-card shadow="never">
        <el-statistic :title="L('顾客评价总数', 'Total Reviews')" :value="reviews.length" />
      </el-card>
    </el-col>
    <el-col :span="8">
      <el-card shadow="never">
        <div class="el-statistic">
          <div class="el-statistic__head">{{ L("平均评分", "Average Rating") }}</div>
          <div class="el-statistic__content">{{ avgRating }}</div>
        </div>
      </el-card>
    </el-col>
    <el-col :span="8">
      <el-card shadow="never">
        <div class="el-statistic">
          <div class="el-statistic__head">{{ L("五星好评率", "5-Star Rate") }}</div>
          <div class="el-statistic__content">{{ fiveStarRate }}</div>
        </div>
      </el-card>
    </el-col>
  </el-row>

  <el-card shadow="never">
    <AdminPageToolbar :refresh="load" :loading="loading">
      <el-input
        v-model="keyword"
        :placeholder="L('搜索顾客、评价内容或商品...', 'Search author, content, or product...')"
        :prefix-icon="Search"
        clearable
        style="width: 280px"
      />
      <el-select
        v-model="ratingFilter"
        :placeholder="L('全部星级', 'All ratings')"
        clearable
        style="width: 140px"
      >
        <el-option v-for="rating in reviewRatingFilters" :key="rating" :label="`${rating} ★`" :value="rating" />
      </el-select>
    </AdminPageToolbar>

    <el-table v-loading="loading" :data="paged" stripe style="width: 100%">
      <el-table-column prop="id" label="ID" width="76" />
      <el-table-column :label="L('商品', 'Product')" min-width="170">
        <template #default="{ row }">
          <el-link type="primary" @click="router.push(`/products/${row.productId}`)">
            {{ productMap.get(row.productId)?.name || `#${row.productId}` }}
          </el-link>
        </template>
      </el-table-column>
      <el-table-column prop="author" :label="L('顾客', 'Customer')" width="120" />
      <el-table-column :label="L('评分', 'Rating')" width="150">
        <template #default="{ row }">
          <el-rate :model-value="row.rating" disabled size="small" />
        </template>
      </el-table-column>
      <el-table-column prop="content" :label="L('评价内容', 'Review')" min-width="260" />
      <el-table-column prop="createdAt" :label="L('日期', 'Date')" width="120" />
      <el-table-column :label="L('状态', 'Status')" width="100"><template #default="{row}"><el-tag :type="row.status==='hidden'?'danger':'success'">{{ row.status==='hidden'?L("已隐藏","Hidden"):L("展示中","Visible") }}</el-tag></template></el-table-column>
      <el-table-column prop="moderationReason" :label="L('处理原因','Moderation reason')" min-width="160" />
      <el-table-column prop="moderatedBy" :label="L('处理人','Moderator')" width="120" />
      <el-table-column :label="L('操作', 'Actions')" width="120" fixed="right">
        <template #default="{ row }">
          <el-button link :type="row.status==='hidden'?'success':'danger'" size="small" @click="moderate(row as Review)">{{ row.status==='hidden'?L("恢复","Restore"):L("隐藏","Hide") }}</el-button>
        </template>
      </el-table-column>
    </el-table>

    <AdminPagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="filtered.length" />
  </el-card>
</template>
