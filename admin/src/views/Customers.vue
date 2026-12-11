<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { ElButton, ElCard, ElInput, ElMessage, ElTable, ElTableColumn } from "element-plus";
import { Search } from "@element-plus/icons-vue";
import { api, type CustomerAccount, type CustomerActivity } from "../api";
import { L } from "../i18n";

const customers = ref<CustomerAccount[]>([]);
const loading = ref(true);
const saving = ref(false);
const keyword = ref("");
const page = ref(1);
const pageSize = ref(10);
const dialogOpen = ref(false);
const activity = ref<CustomerActivity | null>(null);
const form = reactive({
  id: 0,
  nickname: "",
  phone: "",
  password: "",
  deviceType: "",
  ip: "",
  ipLocation: "",
  registeredAt: "",
  lastLoginAt: "",
});

watch([keyword, pageSize], () => {
  page.value = 1;
});

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return customers.value;
  return customers.value.filter((customer) =>
    `${customer.nickname}${customer.phone}${customer.ip}${place(customer)}${customer.deviceType}`.toLowerCase().includes(q),
  );
});

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filtered.value.slice(start, start + pageSize.value);
});

function formatTime(iso: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("zh-CN", { hour12: false });
}

function show(value: string) {
  return value || "—";
}

function place(row: { ipLocation: string }) {
  if (row.ipLocation === "private") return L("内网", "Private network");
  return row.ipLocation;
}

function openEdit(row: CustomerAccount) {
  form.id = row.id;
  form.nickname = row.nickname;
  form.phone = row.phone;
  form.password = "";
  form.deviceType = row.deviceType;
  form.ip = row.ip;
  form.ipLocation = row.ipLocation;
  form.registeredAt = row.registeredAt;
  form.lastLoginAt = row.lastLoginAt;
  activity.value = null;
  dialogOpen.value = true;
  void api.customerActivity(row.id).then((data) => {
    activity.value = data;
  }).catch(() => {
    activity.value = null;
  });
}

function customerPlace(row: unknown) {
  return place(row as CustomerAccount);
}

function editCustomerRow(row: unknown) {
  openEdit(row as CustomerAccount);
}

async function load() {
  loading.value = true;
  try {
    customers.value = await api.customers();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("加载客户列表失败", "Failed to load customers"));
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (form.nickname.trim() === "" || form.phone.trim().length < 6) {
    ElMessage.warning(L("请填写昵称和手机号", "Enter a nickname and phone number"));
    return;
  }
  if (form.password !== "" && form.password.length < 6) {
    ElMessage.warning(L("密码至少 6 位", "Password must be at least 6 characters"));
    return;
  }
  saving.value = true;
  try {
    const saved = await api.updateCustomer(form.id, {
      phone: form.phone.trim(),
      nickname: form.nickname.trim(),
      password: form.password,
    });
    customers.value = customers.value.map((customer) => (customer.id === saved.id ? saved : customer));
    dialogOpen.value = false;
    ElMessage.success(L("客户信息已保存", "Customer saved"));
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("保存客户失败", "Failed to save customer"));
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <div class="page-toolbar">
      <el-input
        v-model="keyword"
        :placeholder="L('搜索昵称 / 手机号 / IP', 'Search nickname, phone, or IP')"
        :prefix-icon="Search"
        clearable
        style="width: 280px"
      />
      <el-button @click="load">{{ L("刷新", "Refresh") }}</el-button>
    </div>

    <el-table
      class="customers-table"
      :data="paged"
      v-loading="loading"
      stripe
      :empty-text="L('暂无客户', 'No customers yet')"
      @row-click="openEdit"
    >
      <el-table-column prop="nickname" :label="L('昵称', 'Nickname')" min-width="120" />
      <el-table-column prop="phone" :label="L('手机号', 'Phone')" width="150" />
      <el-table-column :label="L('访问设备', 'Device')" width="120">
        <template #default="{ row }">{{ show(row.deviceType) }}</template>
      </el-table-column>
      <el-table-column :label="L('IP', 'IP')" min-width="220">
        <template #default="{ row }">
          <div class="customer-ip">
            <span>{{ show(row.ip) }}</span>
            <span v-if="customerPlace(row)" class="customer-ip-place">{{ customerPlace(row) }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="L('注册时间', 'Registered At')" width="180">
        <template #default="{ row }">{{ formatTime(row.registeredAt) }}</template>
      </el-table-column>
      <el-table-column :label="L('登录时间', 'Last Login')" width="180">
        <template #default="{ row }">{{ formatTime(row.lastLoginAt) }}</template>
      </el-table-column>
      <el-table-column :label="L('操作', 'Action')" width="90" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click.stop="editCustomerRow(row)">{{ L("编辑", "Edit") }}</el-button>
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

    <el-dialog v-model="dialogOpen" :title="L('编辑客户', 'Edit Customer')" width="560px">
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item :label="L('昵称', 'Nickname')" required>
          <el-input v-model="form.nickname" maxlength="64" />
        </el-form-item>
        <el-form-item :label="L('手机号', 'Phone')" required>
          <el-input v-model="form.phone" maxlength="20" />
        </el-form-item>
        <el-form-item :label="L('协助重置密码', 'Admin-assisted password reset')">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            maxlength="64"
            :placeholder="L('填写新密码；留空则不修改', 'Set a new password; leave blank to keep the current one')"
          />
        </el-form-item>
        <p class="customer-reset-note">{{ L("重置后，客户的其他登录会话将失效。短信找回将在接入短信服务后实现。", "Resetting revokes existing customer sessions. Phone-based recovery will be added with an SMS provider.") }}</p>
      </el-form>
      <el-descriptions :column="1" border>
        <el-descriptions-item :label="L('访问设备', 'Device')">{{ show(form.deviceType) }}</el-descriptions-item>
        <el-descriptions-item label="IP">{{ show(form.ip) }}</el-descriptions-item>
        <el-descriptions-item :label="L('归属地', 'Location')">{{ place(form) || "—" }}</el-descriptions-item>
        <el-descriptions-item :label="L('注册时间', 'Registered At')">{{ formatTime(form.registeredAt) }}</el-descriptions-item>
        <el-descriptions-item :label="L('登录时间', 'Last Login')">{{ formatTime(form.lastLoginAt) }}</el-descriptions-item>
        <el-descriptions-item :label="L('收货地址', 'Addresses')">
          <div v-if="!activity?.addresses.length">—</div>
          <div v-for="item in activity?.addresses ?? []" :key="item.id">{{ item.name }} · {{ item.phone }} · {{ item.address }}</div>
        </el-descriptions-item>
        <el-descriptions-item :label="L('收藏', 'Favorites')">
          {{ activity?.favorites.length ? activity.favorites.map((item) => item.name || item.productId).join("、") : "—" }}
        </el-descriptions-item>
        <el-descriptions-item :label="L('购物车', 'Cart')">
          {{ activity?.cart.length ? activity.cart.map((item) => `${item.name || item.productId} × ${item.qty}`).join("、") : "—" }}
        </el-descriptions-item>
        <el-descriptions-item :label="L('通知', 'Notifications')">
          {{ activity?.notices.length ? activity.notices.map((item) => item.titleZh).join("、") : "—" }}
        </el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="dialogOpen = false">{{ L("取消", "Cancel") }}</el-button>
        <el-button type="primary" :loading="saving" @click="save">{{ L("保存", "Save") }}</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<style>
.customers-table .el-table__body tr {
  cursor: pointer;
}

.customer-ip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  line-height: 1.35;
}

.customer-ip-place {
  color: #6b7280;
  font-size: 12px;
}
</style>
