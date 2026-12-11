<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import en from "element-plus/es/locale/lang/en";
import zhCn from "element-plus/es/locale/lang/zh-cn";
import vi from "element-plus/es/locale/lang/vi";
import { Bell, ChatDotSquare, DataAnalysis, Goods, Headset, List, Setting, SwitchButton, User, UserFilled } from "@element-plus/icons-vue";
import { api, getToken, setToken, type AdminUser } from "./api";
import { locale, t, toggleLocale } from "./i18n";
import Login from "./views/Login.vue";

const elLocale = computed(() => (locale.value === "en" ? en : locale.value === "vi" ? vi : zhCn));

const route = useRoute();
const router = useRouter();
const user = ref<AdminUser | null>(null);
const checking = ref(true);

const activeMenu = computed(() => {
  if (route.path.startsWith("/products")) return "/products";
  if (route.path.startsWith("/orders")) return "/orders";
  if (route.path.startsWith("/reviews")) return "/reviews";
  if (route.path.startsWith("/support")) return "/support";
  if (route.path.startsWith("/customers")) return "/customers";
  if (route.path.startsWith("/notifications")) return "/notifications";
  if (route.path.startsWith("/settings")) return "/settings";
  if (route.path.startsWith("/admins")) return "/admins";
  return "/dashboard";
});
const pageTitle = computed(() => {
  if (route.path.startsWith("/products")) return t("nav.products");
  if (route.path.startsWith("/orders")) return t("nav.orders");
  if (route.path.startsWith("/reviews")) return t("nav.reviews");
  if (route.path.startsWith("/support")) return t("nav.support");
  if (route.path.startsWith("/customers")) return t("nav.customers");
  if (route.path.startsWith("/notifications")) return t("nav.notifications");
  if (route.path.startsWith("/settings")) return t("nav.settings");
  if (route.path.startsWith("/admins")) return t("nav.admins");
  return t("nav.dashboard");
});

async function verify() {
  if (!getToken()) {
    user.value = null;
    checking.value = false;
    return;
  }
  try {
    user.value = await api.me();
  } catch {
    user.value = null;
  } finally {
    checking.value = false;
  }
}

onMounted(verify);

function onAuthed(nextUser: AdminUser) {
  user.value = nextUser;
}

async function logout() {
  try {
    await api.logout();
  } catch {
    /* ignore */
  }
  setToken("");
  user.value = null;
  router.push("/dashboard");
}
</script>

<template>
  <el-config-provider :locale="elLocale">
    <div v-if="checking" class="login-wrap">
      <el-text type="info">{{ t("nav.checking") }}</el-text>
    </div>
    <Login v-else-if="!user" @ok="onAuthed" />
    <el-container v-else class="admin-layout">
    <el-aside width="220px" class="admin-aside">
      <div class="admin-brand">
        <img class="admin-mark" src="/brand-mark.png" alt="" width="28" height="28" />
        <span>Velnora Admin</span>
      </div>
      <el-menu
        class="admin-menu"
        :default-active="activeMenu"
        background-color="#001529"
        text-color="rgba(255,255,255,0.72)"
        active-text-color="#ffffff"
        router
      >
        <el-menu-item index="/dashboard">
          <el-icon><DataAnalysis /></el-icon>
          <span>{{ t("nav.dashboard") }}</span>
        </el-menu-item>
        <el-menu-item index="/products">
          <el-icon><Goods /></el-icon>
          <span>{{ t("nav.products") }}</span>
        </el-menu-item>
        <el-menu-item index="/orders">
          <el-icon><List /></el-icon>
          <span>{{ t("nav.orders") }}</span>
        </el-menu-item>
        <el-menu-item index="/reviews">
          <el-icon><ChatDotSquare /></el-icon>
          <span>{{ t("nav.reviews") }}</span>
        </el-menu-item>
        <el-menu-item index="/support">
          <el-icon><Headset /></el-icon>
          <span>{{ t("nav.support") }}</span>
        </el-menu-item>
        <el-menu-item index="/customers">
          <el-icon><UserFilled /></el-icon>
          <span>{{ t("nav.customers") }}</span>
        </el-menu-item>
        <el-menu-item index="/notifications">
          <el-icon><Bell /></el-icon>
          <span>{{ t("nav.notifications") }}</span>
        </el-menu-item>
        <el-menu-item index="/settings">
          <el-icon><Setting /></el-icon>
          <span>{{ t("nav.settings") }}</span>
        </el-menu-item>
        <el-menu-item index="/admins">
          <el-icon><User /></el-icon>
          <span>{{ t("nav.admins") }}</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header height="60px" class="admin-header">
        <span class="admin-header-title">{{ pageTitle }}</span>
        <div class="admin-header-right">
          <el-button size="small" @click="toggleLocale">
            {{ locale === "zh" ? "English" : locale === "en" ? "Tiếng Việt" : "简体中文" }}
          </el-button>
          <el-tag type="info" effect="plain">
            <el-icon style="vertical-align: -2px; margin-right: 4px"><User /></el-icon>
            {{ user.username }}
          </el-tag>
          <el-button text type="danger" :icon="SwitchButton" @click="logout">{{ t("nav.logout") }}</el-button>
        </div>
      </el-header>
      <el-main class="admin-main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
  </el-config-provider>
</template>
