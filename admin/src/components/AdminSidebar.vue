<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { Bell, ChatDotSquare, DataAnalysis, Goods, Headset, List, Setting, Ticket, User, UserFilled } from "@element-plus/icons-vue";
import type { AdminUser } from "../api";
import { t } from "../i18n";

const props = defineProps<{ user: AdminUser }>();
const route = useRoute();
const activeMenu = computed(() => {
  const paths = ["products", "campaigns", "orders", "reviews", "support", "customers", "notifications", "reports", "settings", "admins"];
  const match = paths.find((path) => route.path.startsWith(`/${path}`));
  return match ? `/${match}` : "/dashboard";
});
</script>

<template>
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
      <el-menu-item v-if="props.user.role !== 'support'" index="/dashboard">
        <el-icon><DataAnalysis /></el-icon><span>{{ t("nav.dashboard") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role !== 'support'" index="/products">
        <el-icon><Goods /></el-icon><span>{{ t("nav.products") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role === 'super_admin' || props.user.role === 'admin'" index="/campaigns">
        <el-icon><Ticket /></el-icon><span>{{ t("nav.campaigns") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role !== 'support'" index="/orders">
        <el-icon><List /></el-icon><span>{{ t("nav.orders") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role !== 'support'" index="/reviews">
        <el-icon><ChatDotSquare /></el-icon><span>{{ t("nav.reviews") }}</span>
      </el-menu-item>
      <el-menu-item index="/support">
        <el-icon><Headset /></el-icon><span>{{ t("nav.support") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role === 'super_admin' || props.user.role === 'admin'" index="/customers">
        <el-icon><UserFilled /></el-icon><span>{{ t("nav.customers") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role !== 'support'" index="/notifications">
        <el-icon><Bell /></el-icon><span>{{ t("nav.notifications") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role !== 'support'" index="/reports">
        <el-icon><DataAnalysis /></el-icon><span>{{ t("nav.reports") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role === 'super_admin' || props.user.role === 'admin'" index="/settings">
        <el-icon><Setting /></el-icon><span>{{ t("nav.settings") }}</span>
      </el-menu-item>
      <el-menu-item v-if="props.user.role === 'super_admin'" index="/admins">
        <el-icon><User /></el-icon><span>{{ t("nav.admins") }}</span>
      </el-menu-item>
    </el-menu>
  </el-aside>
</template>
