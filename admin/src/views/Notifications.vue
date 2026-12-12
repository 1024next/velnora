<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api, type CustomerAccount } from "../api";
import { L } from "../i18n";
import type { NotificationRecipient, SentNotification } from "../api";

const customers = ref<CustomerAccount[]>([]);
const loadingCustomers = ref(false);
const sending = ref(false);
const audience = ref<"all" | "selected">("all");
const customerIds = ref<number[]>([]);
const history = ref<SentNotification[]>([]);
const recipients = ref<NotificationRecipient[]>([]);
const recipientDialog = ref(false);
const historyLoading = ref(false);
const form = reactive({
  titleZh: "",
  titleEn: "",
  titleVi: "",
  bodyZh: "",
  bodyEn: "",
  bodyVi: "",
  link: "",
});
const recipientCount = computed(() => audience.value === "all" ? customers.value.length : customerIds.value.length);

async function loadCustomers() {
  loadingCustomers.value = true;
  try {
    customers.value = await api.customers();
  } catch {
    ElMessage.error(L("加载客户列表失败", "Failed to load customers"));
  } finally {
    loadingCustomers.value = false;
  }
}

async function loadHistory() {
  historyLoading.value = true;
  try { history.value = await api.notificationHistory(); }
  catch { ElMessage.error(L("加载发送记录失败", "Failed to load notification history")); }
  finally { historyLoading.value = false; }
}

async function showRecipients(item: SentNotification) {
  try { recipients.value = await api.notificationRecipients(item.id); recipientDialog.value = true; }
  catch { ElMessage.error(L("加载接收对象失败", "Failed to load recipients")); }
}

async function send() {
  const required = [form.titleZh, form.titleEn, form.titleVi, form.bodyZh, form.bodyEn, form.bodyVi];
  if (required.some((value) => !value.trim())) {
    ElMessage.warning(L("请填写中文、英文和越南语标题与内容", "Complete the title and message in Chinese, English, and Vietnamese"));
    return;
  }
  if (audience.value === "selected" && customerIds.value.length === 0) {
    ElMessage.warning(L("请选择接收客户", "Select at least one recipient"));
    return;
  }
  sending.value = true;
  try {
    const result = await api.sendNotification({
      ...form,
      link: form.link.trim(),
      allCustomers: audience.value === "all",
      customerIds: audience.value === "all" ? [] : customerIds.value,
    });
    ElMessage.success(L(`已发送给 ${result.recipients} 位客户`, `Sent to ${result.recipients} customers`));
    await loadHistory();
    Object.assign(form, { titleZh: "", titleEn: "", titleVi: "", bodyZh: "", bodyEn: "", bodyVi: "", link: "" });
    customerIds.value = [];
    audience.value = "all";
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : L("发送通知失败", "Failed to send notification"));
  } finally {
    sending.value = false;
  }
}

onMounted(() => { void loadCustomers(); void loadHistory(); });
</script>

<template>
  <div class="notification-admin">
    <el-card shadow="never">
      <template #header>
        <div class="notification-admin-heading">
          <div>
            <strong>{{ L("发送站内通知", "Send in-app notification") }}</strong>
            <p>{{ L("顾客会在商城首页铃铛和通知中心收到消息。", "Customers receive it from the storefront bell and notification center.") }}</p>
          </div>
          <el-tag type="info" effect="plain">{{ L(`预计 ${recipientCount} 位接收者`, `Estimated recipients: ${recipientCount}`) }}</el-tag>
        </div>
      </template>

      <el-form label-position="top" class="notification-admin-form" @submit.prevent="send">
        <el-form-item :label="L('接收范围', 'Audience')" required>
          <el-radio-group v-model="audience">
            <el-radio-button value="all">{{ L("全部客户", "All customers") }}</el-radio-button>
            <el-radio-button value="selected">{{ L("指定客户", "Selected customers") }}</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item v-if="audience === 'selected'" :label="L('选择客户', 'Select customers')" required>
          <el-select
            v-model="customerIds"
            multiple
            filterable
            collapse-tags
            :loading="loadingCustomers"
            :placeholder="L('按昵称或手机号搜索', 'Search by nickname or phone')"
            style="width: 100%"
          >
            <el-option
              v-for="customer in customers"
              :key="customer.id"
              :value="customer.id"
              :label="`${customer.nickname} · ${customer.phone}`"
            />
          </el-select>
        </el-form-item>

        <el-divider content-position="left">{{ L("通知标题（最多 160 字）", "Titles (up to 160 characters)") }}</el-divider>
        <el-row :gutter="16">
          <el-col :xs="24" :md="8">
            <el-form-item label="简体中文" required>
              <el-input v-model="form.titleZh" maxlength="160" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="English" required>
              <el-input v-model="form.titleEn" maxlength="160" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="Tiếng Việt" required>
              <el-input v-model="form.titleVi" maxlength="160" show-word-limit />
            </el-form-item>
          </el-col>
        </el-row>

        <el-divider content-position="left">{{ L("通知内容（最多 255 字）", "Message (up to 255 characters)") }}</el-divider>
        <el-row :gutter="16">
          <el-col :xs="24" :md="8">
            <el-form-item label="简体中文" required>
              <el-input v-model="form.bodyZh" type="textarea" :rows="4" maxlength="255" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="English" required>
              <el-input v-model="form.bodyEn" type="textarea" :rows="4" maxlength="255" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="Tiếng Việt" required>
              <el-input v-model="form.bodyVi" type="textarea" :rows="4" maxlength="255" show-word-limit />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item :label="L('站内跳转路径（可选）', 'Storefront link (optional)')">
          <el-input v-model="form.link" maxlength="128" placeholder="/shop" />
        </el-form-item>

        <div class="notification-admin-footer">
          <span>{{ L("目前发送到站内通知中心，不发送短信或邮件。", "This sends to the in-app notification center; SMS and email are not sent.") }}</span>
          <el-button type="primary" :loading="sending" @click="send">
            {{ L("发送通知", "Send notification") }}
          </el-button>
        </div>
      </el-form>
    </el-card>
    <el-card shadow="never" class="notification-history">
      <template #header><strong>{{ L("发送历史", "Send history") }}</strong></template>
      <el-table v-loading="historyLoading" :data="history" empty-text="暂无发送记录">
        <el-table-column prop="createdAt" :label="L('发送时间', 'Sent at')" min-width="170" />
        <el-table-column prop="titleZh" :label="L('通知标题', 'Title')" min-width="180" />
        <el-table-column prop="recipientCount" :label="L('接收人数', 'Recipients')" width="110" />
        <el-table-column prop="createdBy" :label="L('操作人', 'Sent by')" width="130" />
        <el-table-column :label="L('接收对象', 'Audience')" width="130">
          <template #default="{ row }"><el-button link type="primary" @click="showRecipients(row)">{{ L("查看名单", "View list") }}</el-button></template>
        </el-table-column>
      </el-table>
    </el-card>
    <el-dialog v-model="recipientDialog" :title="L('已发送对象', 'Recipients')" width="min(680px, 94vw)">
      <el-table :data="recipients" max-height="520" empty-text="暂无接收对象">
        <el-table-column prop="id" label="ID" width="90" />
        <el-table-column prop="nickname" :label="L('昵称', 'Nickname')" min-width="150" />
        <el-table-column prop="phone" :label="L('手机号', 'Phone')" min-width="150" />
      </el-table>
    </el-dialog>
  </div>
</template>
