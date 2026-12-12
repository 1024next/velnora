<script setup lang="ts">
import { ref } from "vue";
import { ElButton, ElCard, ElForm, ElFormItem, ElInput, ElMessage } from "element-plus";
import { Lock, User } from "@element-plus/icons-vue";
import { api, setToken, type AdminUser } from "../api";
import { L, locale, toggleLocale } from "../i18n";

const emit = defineEmits<{ ok: [user: AdminUser] }>();
const username = ref("");
const password = ref("");
const pending = ref(false);

async function submit() {
  const user = username.value.trim();
  if (!user || !password.value) {
    ElMessage.warning(L("请填写账号和密码", "Please enter username and password"));
    return;
  }
  pending.value = true;
  try {
    const res = await api.login(user, password.value);
    setToken(res.token);
    ElMessage.success(L("登录成功", "Signed in"));
    emit("ok", res.user);
  } catch (cause) {
    ElMessage.error(
      cause instanceof Error
        ? cause.message
          : L("登录失败", "Sign in failed"),
    );
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="login-wrap">
    <el-card class="login-card" shadow="hover">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px">
        <div>
          <img class="login-mark" src="/brand-mark.png" alt="" width="40" height="40" />
          <h1 class="login-title">{{ L("Velnora 管理后台", "Velnora Admin") }}</h1>
          <p class="login-sub">{{ L("独立站商品与订单管理控制台", "Storefront & Order Management Console") }}</p>
        </div>
        <el-button size="small" @click="toggleLocale">
          {{ locale === "zh" ? "EN" : locale === "en" ? "VI" : "中文" }}
        </el-button>
      </div>

      <el-form label-position="top" @submit.prevent="submit">
        <el-form-item :label="L('账号', 'Username')">
          <el-input
            v-model="username"
            :placeholder="L('请输入账号', 'Enter username')"
            :prefix-icon="User"
            size="large"
            autocomplete="username"
          />
        </el-form-item>
        <el-form-item :label="L('密码', 'Password')">
          <el-input
            v-model="password"
            type="password"
            show-password
            :placeholder="L('请输入密码（至少 6 位）', 'Enter password (min 6 chars)')"
            :prefix-icon="Lock"
            size="large"
            autocomplete="current-password"
          />
        </el-form-item>
        <el-button
          type="primary"
          native-type="submit"
          size="large"
          style="width: 100%; margin-top: 4px"
          :loading="pending"
        >
          {{ L("登录", "Sign In") }}
        </el-button>
      </el-form>

      <p class="login-tip">{{ L("管理员账号由超级管理员开通；首次超管账号需写入数据库。", "Admin accounts are provisioned by a super admin; seed the first super admin in the database.") }}</p>
    </el-card>
  </div>
</template>
