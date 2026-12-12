<script setup lang="ts">
import { computed } from "vue";
import en from "element-plus/es/locale/lang/en";
import zhCn from "element-plus/es/locale/lang/zh-cn";
import vi from "element-plus/es/locale/lang/vi";
import { ElConfigProvider, ElText } from "element-plus";
import { locale, t } from "./i18n";
import { useAdminSession } from "./composables/useAdminSession";
import AdminLayout from "./components/AdminLayout.vue";
import Login from "./views/Login.vue";

const elLocale = computed(() => (locale.value === "en" ? en : locale.value === "vi" ? vi : zhCn));
const { user, checking, onAuthenticated, logout } = useAdminSession();
</script>

<template>
  <el-config-provider :locale="elLocale">
    <div v-if="checking" class="login-wrap">
      <el-text type="info">{{ t("nav.checking") }}</el-text>
    </div>
    <Login v-else-if="!user" @ok="onAuthenticated" />
    <AdminLayout v-else :user="user" @logout="logout" />
  </el-config-provider>
</template>
