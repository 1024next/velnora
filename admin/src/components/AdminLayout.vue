<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import type { AdminUser } from "../api";
import { t, type AdminKey } from "../i18n";
import AdminSidebar from "./AdminSidebar.vue";
import AdminTopBar from "./AdminTopBar.vue";

defineProps<{ user: AdminUser }>();
const emit = defineEmits<{ logout: [] }>();
const route = useRoute();
const pageTitles: Record<string, string> = {
  products: "nav.products",
  campaigns: "nav.campaigns",
  orders: "nav.orders",
  reviews: "nav.reviews",
  support: "nav.support",
  customers: "nav.customers",
  notifications: "nav.notifications",
  reports: "nav.reports",
  settings: "nav.settings",
  admins: "nav.admins",
};
const pageTitle = computed(() => {
  const section = route.path.split("/").filter(Boolean)[0] ?? "";
  return t((pageTitles[section] ?? "nav.dashboard") as AdminKey);
});
</script>

<template>
  <el-container class="admin-layout">
    <AdminSidebar :user="user" />
    <el-container direction="vertical" class="admin-content-layout">
      <AdminTopBar :title="pageTitle" :user="user" @logout="emit('logout')" />
      <el-main class="admin-main"><router-view /></el-main>
    </el-container>
  </el-container>
</template>
