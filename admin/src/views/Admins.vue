<script setup lang="ts">
import AdminPagination from "../components/AdminPagination.vue";
import AdminPageToolbar from "../components/AdminPageToolbar.vue";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { ElButton, ElCard, ElMessage, ElTable, ElTableColumn, ElTag } from "element-plus";
import { Plus } from "@element-plus/icons-vue";
import { api, type AdminUser } from "../api";
import { L } from "../i18n";

const users = ref<AdminUser[]>([]);
const loading = ref(true);
const page = ref(1);
const pageSize = ref(10);
const dialogOpen = ref(false);
const saving = ref(false);
const form = reactive({ username: "", password: "", role: "operator" as AdminUser["role"] });
const roleOptions: Array<{value:AdminUser["role"];label:string}> = [
  {value:"admin",label:"管理员 / Admin"},{value:"operator",label:"运营 / Operator"},{value:"support",label:"客服 / Support"},
];
function roleLabel(role:AdminUser["role"]) { return role==="super_admin"?L("超级管理员","Super admin"):roleOptions.find(x=>x.value===role)?.label??role; }

watch(pageSize, () => {
  page.value = 1;
});

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return users.value.slice(start, start + pageSize.value);
});

async function load() {
  loading.value = true;
  try {
    users.value = await api.users();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("加载管理员列表失败", "Failed to load admins"));
  } finally {
    loading.value = false;
  }
}

async function createAdmin() {
  if (form.username.trim().length < 3 || form.password.length < 6) {
    ElMessage.warning(L("账号至少 3 位，密码至少 6 位", "Username ≥ 3 chars, password ≥ 6 chars"));
    return;
  }
  saving.value = true;
  try {
    await api.register(form.username.trim(), form.password, form.role);
    ElMessage.success(L("管理员已创建", "Admin created"));
    dialogOpen.value = false;
    form.username = "";
    form.password = "";
    form.role = "operator";
    await load();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("创建失败", "Create failed"));
  } finally {
    saving.value = false;
  }
}

async function updateRole(user:AdminUser, role:AdminUser["role"]) {
  try { const saved=await api.updateAdminRole(user.id,role); const i=users.value.findIndex(x=>x.id===user.id);if(i>=0)users.value[i]=saved;ElMessage.success(L("角色已更新","Role updated")); }
  catch(e) { ElMessage.error(e instanceof Error?e.message:L("更新角色失败","Could not update role"));await load(); }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <AdminPageToolbar>
      <strong>{{ L("管理员账号列表", "Admin Accounts") }}</strong>
      <template #actions>
        <el-button type="primary" :icon="Plus" @click="dialogOpen = true">{{ L("新增管理员", "Add Admin") }}</el-button>
      </template>
    </AdminPageToolbar>

    <el-table :data="paged" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="100" />
      <el-table-column prop="username" :label="L('用户名', 'Username')" />
      <el-table-column :label="L('角色', 'Role')" width="150">
        <template #default="{row}">
          <el-tag v-if="row.role==='super_admin'" size="small" effect="plain">{{ roleLabel(row.role) }}</el-tag>
          <el-select v-else :model-value="row.role" size="small" @change="updateRole(row as AdminUser,$event)"><el-option v-for="role in roleOptions" :key="role.value" :label="role.label" :value="role.value" /></el-select>
        </template>
      </el-table-column>
    </el-table>

    <AdminPagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="users.length" />

    <el-dialog v-model="dialogOpen" :title="L('新增管理员', 'Add Admin')" width="420px">
      <el-form label-position="top" @submit.prevent="createAdmin">
        <el-form-item :label="L('账号', 'Username')" required>
          <el-input v-model="form.username" :placeholder="L('至少 3 位', 'At least 3 characters')" />
        </el-form-item>
        <el-form-item :label="L('密码', 'Password')" required>
          <el-input v-model="form.password" type="password" show-password :placeholder="L('至少 6 位', 'At least 6 characters')" />
        </el-form-item>
        <el-form-item :label="L('角色','Role')"><el-select v-model="form.role" style="width:100%"><el-option v-for="role in roleOptions" :key="role.value" :label="role.label" :value="role.value" /></el-select></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogOpen = false">{{ L("取消", "Cancel") }}</el-button>
        <el-button type="primary" :loading="saving" @click="createAdmin">{{ L("创建", "Create") }}</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>
