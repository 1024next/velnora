<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { ElButton, ElCard, ElCol, ElMessage, ElRow } from "element-plus";
import { Refresh } from "@element-plus/icons-vue";
import { api, type SupportMessage, type SupportThread } from "../api";
import { L } from "../i18n";

const threads = ref<SupportThread[]>([]);
const activeSid = ref("");
const messages = ref<SupportMessage[]>([]);
const reply = ref("");
const loading = ref(false);
const sending = ref(false);
let timer: number | undefined;

async function loadThreads() {
  loading.value = true;
  try {
    threads.value = await api.supportThreads();
    if (!activeSid.value && threads.value.length > 0) {
      activeSid.value = threads.value[0].sessionId;
      await loadMessages(activeSid.value);
    } else if (activeSid.value) {
      await loadMessages(activeSid.value);
    }
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : L("加载会话失败", "Failed to load threads"));
  } finally {
    loading.value = false;
  }
}

async function loadMessages(sid: string) {
  if (!sid) return;
  try {
    messages.value = await api.supportMessages(sid);
  } catch {
    /* ignore polling errors */
  }
}

async function selectThread(sid: string) {
  activeSid.value = sid;
  await loadMessages(sid);
}

async function sendReply() {
  const text = reply.value.trim();
  if (!text || !activeSid.value) return;
  sending.value = true;
  try {
    const created = await api.replySupport(activeSid.value, text);
    messages.value.push(created);
    reply.value = "";
    void loadThreads();
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : L("发送失败", "Failed to send"));
  } finally {
    sending.value = false;
  }
}

onMounted(() => {
  void loadThreads();
  timer = window.setInterval(() => {
    void loadThreads();
  }, 6000);
});

onUnmounted(() => {
  if (timer) window.clearInterval(timer);
});
</script>

<template>
  <el-row :gutter="16" style="height: calc(100vh - 112px)">
    <el-col :span="8" style="height: 100%">
      <el-card shadow="never" style="height: 100%; display: flex; flex-direction: column">
        <template #header>
          <div style="display: flex; justify-content: space-between; align-items: center">
            <strong>{{ L("客户会话", "Customer Threads") }} ({{ threads.length }})</strong>
            <el-button size="small" :icon="Refresh" @click="loadThreads">{{ L("刷新", "Refresh") }}</el-button>
          </div>
        </template>
        <div v-if="threads.length === 0" style="color: #9ca3af; text-align: center; padding: 32px 0">
          {{ L("暂无客户咨询消息", "No support messages yet") }}
        </div>
        <div v-else style="display: flex; flex-direction: column; gap: 8px; overflow-y: auto">
          <div
            v-for="th in threads"
            :key="th.sessionId"
            @click="selectThread(th.sessionId)"
            :style="{
              padding: '10px 12px',
              borderRadius: '8px',
              cursor: 'pointer',
              background: th.sessionId === activeSid ? '#ecf5ff' : '#f9fafb',
              border: th.sessionId === activeSid ? '1px solid #409eff' : '1px solid #e5e7eb',
            }"
          >
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px">
              <strong style="font-size: 14px">{{ th.customerName }}</strong>
              <span style="font-size: 11px; color: #6b7280">{{ th.lastAt }}</span>
            </div>
            <div style="font-size: 12px; color: #4b5563; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
              {{ th.lastMessage }}
            </div>
          </div>
        </div>
      </el-card>
    </el-col>

    <el-col :span="16" style="height: 100%">
      <el-card shadow="never" style="height: 100%; display: flex; flex-direction: column" body-style="flex: 1; display: flex; flex-direction: column; overflow: hidden">
        <template #header>
          <strong>
            {{ activeSid ? `${L("当前会话", "Active Thread")}: ${activeSid}` : L("请选择左侧会话", "Select a thread") }}
          </strong>
        </template>
        <div style="flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-bottom: 12px">
          <div
            v-for="m in messages"
            :key="m.id"
            :style="{
              alignSelf: m.sender === 'agent' ? 'flex-end' : 'flex-start',
              maxWidth: '72%',
              padding: '8px 12px',
              borderRadius: '10px',
              background: m.sender === 'agent' ? '#409eff' : '#f3f4f6',
              color: m.sender === 'agent' ? '#ffffff' : '#111827',
              fontSize: '14px',
            }"
          >
            <div>{{ m.content }}</div>
            <div :style="{ fontSize: '11px', marginTop: '4px', opacity: 0.7 }">{{ m.createdAt }}</div>
          </div>
        </div>
        <div style="display: flex; gap: 8px; padding-top: 12px; border-top: 1px solid #e5e7eb">
          <el-input
            v-model="reply"
            :disabled="!activeSid"
            :placeholder="L('输入回复内容，按 Enter 发送...', 'Type a reply and press Enter...')"
            @keyup.enter="sendReply"
          />
          <el-button type="primary" :loading="sending" :disabled="!activeSid || !reply.trim()" @click="sendReply">
            {{ L("发送", "Send") }}
          </el-button>
        </div>
      </el-card>
    </el-col>
  </el-row>
</template>
