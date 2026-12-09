<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { Search } from "@element-plus/icons-vue";
import { api, type Order } from "../api";
import { L } from "../i18n";

interface CustomerRow {
  key: string;
  name: string;
  phone: string;
  address: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
}

const orders = ref<Order[]>([]);
const loading = ref(false);
const keyword = ref("");
const page = ref(1);
const pageSize = ref(10);

watch([keyword, pageSize], () => {
  page.value = 1;
});

const customers = computed<CustomerRow[]>(() => {
  const map = new Map<string, CustomerRow>();
  for (const order of orders.value) {
    const key = order.contact.phone || order.contact.name;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        name: order.contact.name,
        phone: order.contact.phone,
        address: order.contact.address,
        orderCount: 1,
        totalSpent: order.total,
        lastOrderAt: order.createdAt,
      });
    } else {
      existing.orderCount += 1;
      existing.totalSpent += order.total;
      if (order.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = order.createdAt;
        existing.address = order.contact.address;
      }
    }
  }
  const q = keyword.value.trim();
  const list = Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent);
  if (!q) return list;
  return list.filter((c) => `${c.name}${c.phone}${c.address}`.includes(q));
});

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return customers.value.slice(start, start + pageSize.value);
});

function formatTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("zh-CN", { hour12: false });
}

async function load() {
  loading.value = true;
  try {
    orders.value = await api.orders();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("加载客户列表失败", "Failed to load customers"));
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <div class="page-toolbar">
      <el-input
        v-model="keyword"
        :placeholder="L('搜索客户姓名 / 手机号 / 地址', 'Search name, phone, or address...')"
        :prefix-icon="Search"
        clearable
        style="width: 280px"
      />
      <el-button @click="load">{{ L("刷新", "Refresh") }}</el-button>
    </div>

    <el-table :data="paged" v-loading="loading" stripe :empty-text="L('暂无下单客户', 'No customers yet')">
      <el-table-column prop="name" :label="L('客户姓名', 'Name')" width="140" />
      <el-table-column prop="phone" :label="L('手机号', 'Phone')" width="150" />
      <el-table-column prop="address" :label="L('最近收件地址', 'Latest Address')" min-width="220" />
      <el-table-column prop="orderCount" :label="L('下单次数', 'Orders')" width="100" />
      <el-table-column :label="L('累计消费', 'Total Spent')" width="120">
        <template #default="{ row }">¥{{ row.totalSpent }}</template>
      </el-table-column>
      <el-table-column :label="L('最近下单', 'Last Order')" width="180">
        <template #default="{ row }">{{ formatTime(row.lastOrderAt) }}</template>
      </el-table-column>
    </el-table>

    <div class="table-pagination">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50]"
        :total="customers.length"
        layout="total, sizes, prev, pager, next"
        background
      />
    </div>
  </el-card>
</template>
