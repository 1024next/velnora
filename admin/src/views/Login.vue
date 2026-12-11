<script setup lang="ts">
import { ref } from "vue";
import { ElButton, ElCard, ElForm, ElFormItem, ElInput, ElMessage, ElTabPane, ElTabs } from "element-plus";
import { Lock, User } from "@element-plus/icons-vue";
import { api, setToken, type AdminUser } from "../api";
import { L, locale, toggleLocale } from "../i18n";
import type { AdminAuthMode } from "../domain/auth";

const emit = defineEmits<{ ok: [user: AdminUser] }>();
const mode = ref<AdminAuthMode>("login");
const username = ref("admin");
const password = ref("");
const confirm = ref("");
const pending = ref(false);

function handleTabChange() {
  if (mode.value === "register" && username.value === "admin") {
    username.value = "";
  }
  password.value = "";
  confirm.value = "";
}

async function submit() {
  const user = username.value.trim();
  if (!user || !password.value) {
    ElMessage.warning(L("请填写账号和密码", "Please enter username and password"));
    return;
  }
  if (mode.value === "register") {
    if (user.length < 3) {
      ElMessage.warning(L("账号至少 3 位", "Username must be at least 3 characters"));
      return;
    }
    if (password.value.length < 6) {
      ElMessage.warning(L("密码至少 6 位", "Password must be at least 6 characters"));
      return;
    }
    if (password.value !== confirm.value) {
      ElMessage.warning(L("两次输入的密码不一致", "Passwords do not match"));
      return;
    }
  }

  pending.value = true;
  try {
    const res =
      mode.value === "login"
        ? await api.login(user, password.value)
        : await api.register(user, password.value);
    setToken(res.token);
    ElMessage.success(mode.value === "login" ? L("登录成功", "Signed in") : L("注册成功", "Registered"));
    emit("ok", res.user);
  } catch (cause) {
    ElMessage.error(
      cause instanceof Error
        ? cause.message
        : mode.value === "login"
          ? L("登录失败", "Sign in failed")
          : L("注册失败", "Registration failed"),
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

      <el-tabs v-model="mode" stretch @tab-change="handleTabChange">
        <el-tab-pane :label="L('登录', 'Sign In')" name="login" />
        <el-tab-pane :label="L('注册管理员', 'Register')" name="register" />
      </el-tabs>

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
            :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
          />
        </el-form-item>
        <el-form-item v-if="mode === 'register'" :label="L('确认密码', 'Confirm Password')">
          <el-input
            v-model="confirm"
            type="password"
            show-password
            :placeholder="L('请再次输入密码', 'Re-enter password')"
            :prefix-icon="Lock"
            size="large"
            autocomplete="new-password"
          />
        </el-form-item>
        <el-button
          type="primary"
          native-type="submit"
          size="large"
          style="width: 100%; margin-top: 4px"
          :loading="pending"
        >
          {{ mode === "login" ? L("登录", "Sign In") : L("注册并登录", "Register & Sign In") }}
        </el-button>
      </el-form>

      <p class="login-tip">{{ L("默认管理员账号：admin / 123456", "Default admin: admin / 123456") }}</p>
    </el-card>
  </div>
</template>
