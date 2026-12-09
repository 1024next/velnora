<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../api";
import { L } from "../i18n";

const loading = ref(false);
const saving = ref(false);
const form = reactive({
  name: "",
  place: "",
  address: "",
  hours: "",
  shipNote: "",
});

async function load() {
  loading.value = true;
  try {
    const catalog = await api.catalog();
    Object.assign(form, catalog.shop);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("加载店铺信息失败", "Failed to load shop info"));
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (!form.name.trim() || !form.place.trim()) {
    ElMessage.warning(L("请填写店铺名称和所在城市", "Please enter shop name and city"));
    return;
  }
  saving.value = true;
  try {
    await api.updateShop({ ...form });
    ElMessage.success(L("店铺信息已保存，前端店面已同步更新", "Shop settings saved and synced to storefront"));
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("保存失败", "Save failed"));
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never" v-loading="loading" style="max-width: 720px">
    <template #header>
      <div style="display: flex; justify-content: space-between; align-items: center">
        <strong>{{ L("店铺基础信息", "Store Information") }}</strong>
        <el-button type="primary" :loading="saving" @click="save">{{ L("保存设置", "Save Settings") }}</el-button>
      </div>
    </template>

    <el-form label-position="top" @submit.prevent="save">
      <div class="form-grid">
        <el-form-item :label="L('店铺名称', 'Store Name')" required>
          <el-input v-model="form.name" placeholder="Velnora" />
        </el-form-item>
        <el-form-item :label="L('所在城市', 'City')" required>
          <el-input v-model="form.place" :placeholder="L('杭州', 'Hangzhou')" />
        </el-form-item>
      </div>
      <el-form-item :label="L('工作室地址', 'Studio Address')">
        <el-input v-model="form.address" :placeholder="L('西湖区天目山路 188 号', '188 Tianmushan Rd, Xihu')" />
      </el-form-item>
      <el-form-item :label="L('营业时间', 'Business Hours')">
        <el-input v-model="form.hours" :placeholder="L('周二至周日 11:00–19:00', 'Tue–Sun 11:00–19:00')" />
      </el-form-item>
      <el-form-item :label="L('发货说明', 'Shipping Note')">
        <el-input v-model="form.shipNote" :placeholder="L('16:00 前下单，明日寄出', 'Orders before 16:00 ship next day')" />
      </el-form-item>
    </el-form>
  </el-card>
</template>
