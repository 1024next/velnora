<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { ElButton, ElCard, ElMessage, ElRadioButton, ElRadioGroup, ElTable, ElTableColumn } from "element-plus";
import { api, type Order, type OrderStatus } from "../api";
import { L, statusText } from "../i18n";
import { orderPageSizes, orderStatuses, orderStatusTagType, type OrderStatusFilter } from "../domain/orders";

const orders = ref<Order[]>([]);
const loading = ref(true);
const statusFilter = ref<OrderStatusFilter>("");
const page = ref(1);
const pageSize = ref(10);
const current = ref<Order | null>(null);
const drawerOpen = ref(false);

watch([statusFilter, pageSize], () => {
  page.value = 1;
});

const filtered = computed(() =>
  statusFilter.value ? orders.value.filter((order) => order.status === statusFilter.value) : orders.value,
);

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filtered.value.slice(start, start + pageSize.value);
});

function formatTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("zh-CN", { hour12: false });
}

async function load() {
  loading.value = true;
  try {
    orders.value = await api.orders();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("没有读到订单", "Failed to load orders"));
  } finally {
    loading.value = false;
  }
}

function openDetail(order: Order) {
  current.value = order;
  drawerOpen.value = true;
}

function openOrderRow(row: unknown) {
  openDetail(row as Order);
}

async function setStatus(status: OrderStatus) {
  if (!current.value || current.value.status === status) return;
  try {
    const saved = await api.updateOrder(current.value.id, status);
    orders.value = orders.value.map((order) => (order.id === saved.id ? saved : order));
    current.value = saved;
    ElMessage.success(L(`订单状态已更新为「${statusText(status)}」`, `Status updated to "${statusText(status)}"`));
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("状态更新失败", "Update failed"));
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <div class="page-toolbar">
      <el-radio-group v-model="statusFilter">
        <el-radio-button value="">{{ L("全部订单", "All") }}</el-radio-button>
        <el-radio-button value="pending">{{ statusText("pending") }}</el-radio-button>
        <el-radio-button value="shipped">{{ statusText("shipped") }}</el-radio-button>
        <el-radio-button value="done">{{ statusText("done") }}</el-radio-button>
      </el-radio-group>
      <el-button @click="load">{{ L("刷新", "Refresh") }}</el-button>
    </div>

    <el-table :data="paged" v-loading="loading" stripe style="width: 100%">
      <el-table-column prop="id" :label="L('订单号', 'Order ID')" width="140" />
      <el-table-column :label="L('下单时间', 'Created At')" width="180">
        <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column :label="L('收件人', 'Recipient')" min-width="160">
        <template #default="{ row }">
          <div>{{ row.contact.name }}</div>
          <div style="font-size: 12px; color: #6b7280">{{ row.contact.phone }}</div>
        </template>
      </el-table-column>
      <el-table-column :label="L('商品数', 'Items')" width="100">
        <template #default="{ row }">{{ row.items.length }} {{ L("件", "pcs") }}</template>
      </el-table-column>
      <el-table-column :label="L('金额', 'Total')" width="110">
        <template #default="{ row }">¥{{ row.total }}</template>
      </el-table-column>
      <el-table-column :label="L('状态', 'Status')" width="110">
        <template #default="{ row }">
          <el-tag :type="orderStatusTagType(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="L('操作', 'Action')" width="120" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openOrderRow(row)">{{ L("查看详情", "Details") }}</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="table-pagination">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :page-sizes="orderPageSizes"
        :total="filtered.length"
        layout="total, sizes, prev, pager, next"
        background
      />
    </div>

    <el-drawer
      v-model="drawerOpen"
      :title="current ? `${L('订单', 'Order')} ${current.id}` : L('订单详情', 'Order Details')"
      size="460px"
    >
      <template v-if="current">
        <el-descriptions :column="1" border style="margin-bottom: 20px">
          <el-descriptions-item :label="L('下单时间', 'Created At')">{{ formatTime(current.createdAt) }}</el-descriptions-item>
          <el-descriptions-item :label="L('总金额', 'Total')">¥{{ current.total }}</el-descriptions-item>
          <el-descriptions-item :label="L('收件人', 'Recipient')">{{ current.contact.name }}</el-descriptions-item>
          <el-descriptions-item :label="L('手机号', 'Phone')">{{ current.contact.phone }}</el-descriptions-item>
          <el-descriptions-item :label="L('收件地址', 'Address')">{{ current.contact.address }}</el-descriptions-item>
          <el-descriptions-item v-if="current.contact.note" :label="L('备注', 'Note')">{{ current.contact.note }}</el-descriptions-item>
        </el-descriptions>

        <div style="margin-bottom: 20px">
          <div style="font-size: 13px; color: #6b7280; margin-bottom: 8px">{{ L("流转状态", "Order Status") }}</div>
          <el-radio-group :model-value="current.status" @change="(val) => setStatus(val as OrderStatus)">
            <el-radio-button v-for="status in orderStatuses" :key="status" :value="status">
              {{ statusText(status) }}
            </el-radio-button>
          </el-radio-group>
        </div>

        <el-table v-loading="loading" :data="current.items" border size="small">
          <el-table-column prop="name" :label="L('商品', 'Product')" />
          <el-table-column :label="L('数量', 'Qty')" width="90">
            <template #default="{ row }">{{ row.qty }} {{ row.unit }}</template>
          </el-table-column>
          <el-table-column :label="L('小计', 'Subtotal')" width="90">
            <template #default="{ row }">¥{{ row.price * row.qty }}</template>
          </el-table-column>
        </el-table>
      </template>
    </el-drawer>
  </el-card>
</template>
