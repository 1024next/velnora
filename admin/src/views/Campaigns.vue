<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api, type CouponCampaign } from "../api";
import { L, locale } from "../i18n";

const loading = ref(true);
const saving = ref(false);
const form = reactive<CouponCampaign>({
  activityId: 10001,
  code: "WELCOME_199_20",
  titleZh: "",
  titleEn: "",
  titleVi: "",
  descriptionZh: "",
  descriptionEn: "",
  descriptionVi: "",
  minimumSpend: 199,
  discountAmount: 20,
  startsAt: "",
  endsAt: "",
  active: true,
  claimed: false,
});
const rulesSummary = computed(() => locale.value === "zh"
  ? `顾客下单满 ¥${form.minimumSpend} 减 ¥${form.discountAmount}；结束时间之后不能领取新券。`
  : locale.value === "vi"
    ? `Khách giảm ¥${form.discountAmount} cho đơn từ ¥${form.minimumSpend}; hết thời gian sẽ ngừng nhận lượt mới.`
    : `Customers save ¥${form.discountAmount} on orders of ¥${form.minimumSpend}+; new claims stop after the end time.`);

function toLocalInput(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

async function load() {
  loading.value = true;
  try {
    const data = await api.welcomeCampaign();
    Object.assign(form, data, { startsAt: toLocalInput(data.startsAt), endsAt: toLocalInput(data.endsAt) });
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("加载活动信息失败", "Could not load campaign"));
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (!form.startsAt) {
    ElMessage.warning(L("请设置活动开始时间", "Set a campaign start time"));
    return;
  }
  if (form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) {
    ElMessage.warning(L("结束时间必须晚于开始时间", "The end time must be after the start time"));
    return;
  }
  saving.value = true;
  try {
    const updated = await api.saveWelcomeCampaign({
      ...form,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : "",
    });
    Object.assign(form, updated, { startsAt: toLocalInput(updated.startsAt), endsAt: toLocalInput(updated.endsAt) });
    ElMessage.success(L("活动信息已保存并同步到商城", "Campaign saved and synced to the storefront"));
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("保存活动失败", "Could not save campaign"));
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never" v-loading="loading">
    <template #header>
      <div class="campaign-admin-header">
        <div>
          <strong>{{ L("新人优惠券活动", "Welcome coupon campaign") }}</strong>
          <p>{{ L("配置商城首次访问弹层、领取规则和结算优惠。每个顾客限领一次。", "Configure the first-visit storefront offer and checkout discount. One claim per customer.") }}</p>
          <el-tag size="small" effect="plain">{{ L("活动 ID", "Activity ID") }} · {{ form.activityId }}</el-tag>
        </div>
        <el-button type="primary" :loading="saving" @click="save">{{ L("保存活动", "Save campaign") }}</el-button>
      </div>
    </template>

    <el-form label-position="top" @submit.prevent="save">
      <div class="campaign-admin-rules">
        <el-form-item :label="L('活动状态', 'Campaign status')">
          <el-switch v-model="form.active" :active-text="L('已启用', 'Active')" :inactive-text="L('已停用', 'Inactive')" />
        </el-form-item>
        <el-form-item :label="L('订单满额门槛（元）', 'Minimum order (CNY)')" required>
          <el-input-number v-model="form.minimumSpend" :min="1" :max="1000000" :precision="0" />
        </el-form-item>
        <el-form-item :label="L('优惠金额（元）', 'Discount (CNY)')" required>
          <el-input-number v-model="form.discountAmount" :min="1" :max="1000000" :precision="0" />
        </el-form-item>
        <el-form-item :label="L('开始时间', 'Starts at')" required>
          <el-input v-model="form.startsAt" type="datetime-local" />
        </el-form-item>
        <el-form-item :label="L('结束时间（留空表示长期有效）', 'Ends at (leave blank for no end date)')">
          <el-input v-model="form.endsAt" type="datetime-local" />
        </el-form-item>
      </div>

      <el-divider content-position="left">{{ L("弹层文案（多语言）", "Popup content (localized)") }}</el-divider>
      <el-row :gutter="16">
        <el-col :xs="24" :lg="8">
          <el-form-item label="简体中文 · 标题" required>
            <el-input v-model="form.titleZh" maxlength="120" show-word-limit />
          </el-form-item>
          <el-form-item label="简体中文 · 说明">
            <el-input v-model="form.descriptionZh" type="textarea" :rows="3" maxlength="255" show-word-limit />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :lg="8">
          <el-form-item label="English · Title" required>
            <el-input v-model="form.titleEn" maxlength="120" show-word-limit />
          </el-form-item>
          <el-form-item label="English · Description">
            <el-input v-model="form.descriptionEn" type="textarea" :rows="3" maxlength="255" show-word-limit />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :lg="8">
          <el-form-item label="Tiếng Việt · Tiêu đề" required>
            <el-input v-model="form.titleVi" maxlength="120" show-word-limit />
          </el-form-item>
          <el-form-item label="Tiếng Việt · Mô tả">
            <el-input v-model="form.descriptionVi" type="textarea" :rows="3" maxlength="255" show-word-limit />
          </el-form-item>
        </el-col>
      </el-row>
      <el-alert
        :title="rulesSummary"
        type="info"
        :closable="false"
        show-icon
      />
    </el-form>
  </el-card>
</template>

<style scoped>
.campaign-admin-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.campaign-admin-header strong { font-size: 16px; }
.campaign-admin-header p { margin: 6px 0 0; color: #6b7280; font-size: 13px; }
.campaign-admin-rules { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 16px; }
@media (max-width: 850px) { .campaign-admin-rules { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .campaign-admin-header { align-items: flex-start; flex-direction: column; } .campaign-admin-rules { grid-template-columns: 1fr; } }
</style>
