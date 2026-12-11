<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { ElButton, ElCard, ElMessage } from "element-plus";
import { api, type Order, type Product } from "../api";
import { L, statusText } from "../i18n";

const router = useRouter();
const products = ref<Product[]>([]);
const orders = ref<Order[]>([]);
const loading = ref(true);

const revenue = computed(() => orders.value.reduce((sum, o) => sum + o.total, 0));
const pendingOrders = computed(() => orders.value.filter((o) => o.status === "pending").length);
const lowStock = computed(() => products.value.filter((p) => p.stock <= 5));
const recentOrders = computed(() => orders.value.slice(0, 5));

async function load() {
  loading.value = true;
  try {
    const [p, o] = await Promise.all([api.products(), api.orders()]);
    products.value = p;
    orders.value = o;
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("加载概览失败", "Failed to load dashboard"));
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="stat-grid" style="grid-template-columns: repeat(4, minmax(0, 1fr))">
      <el-card shadow="never">
        <div class="stat-label">{{ L("累计成交额", "Total Revenue") }}</div>
        <div class="stat-value">¥{{ revenue.toLocaleString("zh-CN") }}</div>
      </el-card>
      <el-card shadow="never">
        <div class="stat-label">{{ L("订单总数", "Total Orders") }}</div>
        <div class="stat-value">{{ orders.length }}</div>
      </el-card>
      <el-card shadow="never">
        <div class="stat-label">{{ L("待发出订单", "Pending Orders") }}</div>
        <div class="stat-value" style="color: #d97706">{{ pendingOrders }}</div>
      </el-card>
      <el-card shadow="never">
        <div class="stat-label">{{ L("在售商品 / 低库存", "Products / Low Stock") }}</div>
        <div class="stat-value">{{ products.length }} / {{ lowStock.length }}</div>
      </el-card>
    </div>

    <div style="display: grid; grid-template-columns: 1.3fr 1fr; gap: 16px">
      <el-card shadow="never">
        <template #header>
          <div style="display: flex; justify-content: space-between; align-items: center">
            <strong>{{ L("最近订单", "Recent Orders") }}</strong>
            <el-button link type="primary" @click="router.push('/orders')">{{ L("查看全部", "View All") }}</el-button>
          </div>
        </template>
        <el-table v-loading="loading" :data="recentOrders" size="small" :empty-text="L('暂无订单', 'No orders yet')">
          <el-table-column prop="id" :label="L('订单号', 'Order ID')" width="120" />
          <el-table-column :label="L('收件人', 'Recipient')">
            <template #default="scope">{{ scope?.row?.contact?.name || "—" }}</template>
          </el-table-column>
          <el-table-column :label="L('金额', 'Total')" width="90">
            <template #default="scope">¥{{ scope?.row?.total ?? 0 }}</template>
          </el-table-column>
          <el-table-column :label="L('状态', 'Status')" width="100">
            <template #default="scope">
              <template v-if="scope?.row">
                <el-tag
                  size="small"
                  :type="scope.row.status === 'pending' ? 'warning' : scope.row.status === 'shipped' ? 'primary' : 'success'"
                >
                  {{ statusText(scope.row.status) }}
                </el-tag>
              </template>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <el-card shadow="never">
        <template #header>
          <div style="display: flex; justify-content: space-between; align-items: center">
            <strong>{{ L("低库存预警（≤5）", "Low Stock Alert (≤5)") }}</strong>
            <el-button link type="primary" @click="router.push('/products')">{{ L("去补货", "Restock") }}</el-button>
          </div>
        </template>
        <el-table v-loading="loading" :data="lowStock" size="small" :empty-text="L('库存充足', 'Stock is healthy')">
          <el-table-column prop="name" :label="L('商品', 'Product')" />
          <el-table-column :label="L('剩余', 'Left')" width="100">
            <template #default="scope">
              <el-tag v-if="scope?.row" type="danger" size="small" effect="plain">
                {{ scope.row.stock }} {{ scope.row.unit }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="L('操作', 'Action')" width="80">
            <template #default="scope">
              <el-button
                v-if="scope?.row"
                link
                type="primary"
                @click="router.push(`/products/${scope.row.id}`)"
              >{{ L("编辑", "Edit") }}</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>
  </div>
</template>
