<script setup lang="ts">
import AdminPagination from "../components/AdminPagination.vue";
import AdminPageToolbar from "../components/AdminPageToolbar.vue";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElButton, ElCard, ElImage, ElInput, ElMessage, ElOption, ElSelect, ElTable, ElTableColumn } from "element-plus";
import { Plus, Search } from "@element-plus/icons-vue";
import { api, categories, type InventoryMovement, type Product } from "../api";
import { catText, L, locale } from "../i18n";
import ProductEdit from "./ProductEdit.vue";

const router = useRouter();
const route = useRoute();
const products = ref<Product[]>([]);
const loading = ref(true);
const editOpen = ref(false);
const editId = ref("new");
const keyword = ref("");
const category = ref("");
const page = ref(1);
const pageSize = ref(20);
const inventoryOpen = ref(false);
const inventoryLoading = ref(false);
const movements = ref<InventoryMovement[]>([]);

async function showInventory() {
  inventoryOpen.value = true;
  inventoryLoading.value = true;
  try { movements.value = await api.inventoryMovements(); }
  catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : L("加载库存流水失败", "Failed to load inventory movements")); }
  finally { inventoryLoading.value = false; }
}

watch([keyword, category, pageSize], () => {
  page.value = 1;
});

const filtered = computed(() =>
  products.value.filter((item) => {
    if (category.value && item.category !== category.value) return false;
    const q = keyword.value.trim().toLowerCase();
    if (!q) return true;
    return `${item.name}${item.nameEn ?? ""}${item.id}${item.series}${item.origin}`.toLowerCase().includes(q);
  }),
);

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filtered.value.slice(start, start + pageSize.value);
});

const totalStock = computed(() => products.value.reduce((sum, item) => sum + item.stock, 0));
const lowStockCount = computed(() => products.value.filter((item) => item.stock <= 5).length);
const featuredCount = computed(() => products.value.filter((item) => item.featured).length);

watch(
  () => route.query.edit,
  (value) => {
    if (typeof value !== "string") return;
    editId.value = value;
    editOpen.value = true;
  },
  { immediate: true },
);

function openEditor(id = "new") {
  void router.push({ path: "/products", query: { edit: id } });
}

function closeEditor() {
  editOpen.value = false;
  if (route.query.edit) void router.replace({ path: "/products", query: {} });
}

async function savedEditor() {
  closeEditor();
  await load();
}

async function load() {
  loading.value = true;
  try {
    products.value = await api.products();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("没有读到商品目录", "Failed to load products"));
  } finally {
    loading.value = false;
  }
}

async function remove(id: string) {
  try {
    await api.deleteProduct(id);
    ElMessage.success(L("已移出目录", "Product deleted"));
    await load();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("删除失败", "Delete failed"));
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="stat-grid">
      <el-card shadow="never">
        <div class="stat-label">{{ L("在售商品", "Active Products") }}</div>
        <div class="stat-value">{{ products.length }}</div>
      </el-card>
      <el-card shadow="never">
        <div class="stat-label">{{ L("总库存", "Total Stock") }}</div>
        <div class="stat-value">{{ totalStock }}</div>
      </el-card>
      <el-card shadow="never">
        <div class="stat-label">{{ L("低库存（≤5）", "Low Stock (≤5)") }}</div>
        <div class="stat-value">{{ lowStockCount }}</div>
      </el-card>
    </div>

    <el-card shadow="never">
      <AdminPageToolbar>
        <div class="page-filters">
          <el-input
            v-model="keyword"
            :placeholder="L('搜索商品名称 / 编号 / 产地', 'Search name, ID, or origin...')"
            :prefix-icon="Search"
            clearable
            style="width: 260px"
          />
          <el-select v-model="category" :placeholder="L('全部分类', 'All categories')" clearable style="width: 150px">
            <el-option v-for="item in categories" :key="item.id" :label="catText(item.id)" :value="item.id" />
          </el-select>
        </div>
        <template #actions>
          <el-button @click="showInventory">{{ L("库存流水", "Inventory log") }}</el-button>
          <el-button type="primary" :icon="Plus" @click="openEditor()">{{ L("新增商品", "New Product") }}</el-button>
        </template>
      </AdminPageToolbar>

      <el-table :data="paged" v-loading="loading" stripe style="width: 100%">
        <el-table-column :label="L('图片', 'Image')" width="76">
          <template #default="{ row }">
            <el-image
              v-if="row.image"
              :src="row.image"
              :preview-src-list="row.images?.length ? row.images : [row.image]"
              preview-teleported
              fit="cover"
              style="width: 48px; height: 48px; border-radius: 6px; display: block"
            />
          </template>
        </el-table-column>
        <el-table-column prop="name" :label="L('商品名称', 'Product')" min-width="180">
          <template #default="{ row }">
            <div style="display: flex; align-items: center; gap: 8px">
              <strong>{{ locale !== "zh" && row.nameEn ? row.nameEn : row.name }}</strong>
              <el-tag v-if="row.featured" type="warning" size="small">{{ L("主推", "Featured") }}</el-tag>
              <el-tag v-if="row.id.startsWith('demo-')" type="info" size="small">{{ L("演示", "Demo") }}</el-tag>
            </div>
            <div style="font-size: 12px; color: #6b7280">
              {{ locale !== "zh" && row.summaryEn ? row.summaryEn : row.summary }}
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="L('分类', 'Category')" width="110">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ catText(row.category) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="price" :label="L('价格', 'Price')" width="110">
          <template #default="{ row }">¥{{ row.price }}</template>
        </el-table-column>
        <el-table-column prop="stock" :label="L('库存', 'Stock')" width="110">
          <template #default="{ row }">
            <el-tag :type="row.stock <= 5 ? 'danger' : 'success'" size="small" effect="plain">
              {{ row.stock }} {{ row.unit }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="origin" :label="L('产地', 'Origin')" width="110" />
        <el-table-column prop="spec" :label="L('规格', 'Spec')" min-width="120" />
        <el-table-column :label="L('操作', 'Actions')" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEditor(row.id)">{{ L("编辑", "Edit") }}</el-button>
            <el-popconfirm :title="L('确认从目录移出该商品？', 'Delete this product?')" @confirm="remove(row.id)">
              <template #reference>
                <el-button link type="danger">{{ L("删除", "Delete") }}</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>

      <AdminPagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="filtered.length" />
    </el-card>

    <el-dialog
      v-model="editOpen"
      width="min(1120px, calc(100vw - 32px))"
      top="3vh"
      destroy-on-close
      :show-close="false"
      :close-on-click-modal="false"
      class="product-edit-modal"
    >
      <ProductEdit
        v-if="editOpen"
        :key="editId"
        :product-id="editId"
        :featured-count="featuredCount"
        @cancel="closeEditor"
        @saved="savedEditor"
      />
    </el-dialog>
    <el-dialog v-model="inventoryOpen" :title="L('库存流水', 'Inventory movements')" width="min(1050px, calc(100vw - 32px))">
      <el-table :data="movements" v-loading="inventoryLoading" max-height="65vh" empty-text="暂无库存流水">
        <el-table-column prop="createdAt" :label="L('时间', 'Time')" min-width="170" />
        <el-table-column prop="productName" :label="L('商品', 'Product')" min-width="150" />
        <el-table-column :label="L('变更', 'Change')" width="90"><template #default="{row}">{{ row.delta > 0 ? `+${row.delta}` : row.delta }}</template></el-table-column>
        <el-table-column :label="L('库存变化', 'Stock')" width="120"><template #default="{row}">{{ row.stockBefore }} → {{ row.stockAfter }}</template></el-table-column>
        <el-table-column prop="reason" :label="L('原因', 'Reason')" min-width="200" />
        <el-table-column prop="actorName" :label="L('操作人', 'Operator')" width="130" />
        <el-table-column prop="referenceId" :label="L('关联订单', 'Reference')" width="150" />
      </el-table>
    </el-dialog>
  </div>
</template>
