<script setup lang="ts">
import { SwitchButton, User } from "@element-plus/icons-vue";
import { locale, t, toggleLocale } from "../i18n";
import type { AdminUser } from "../api";

defineProps<{ title: string; user: AdminUser }>();
defineEmits<{ logout: [] }>();
</script>

<template>
  <el-header height="60px" class="admin-header">
    <span class="admin-header-title">{{ title }}</span>
    <div class="admin-header-right">
      <el-button size="small" @click="toggleLocale">
        {{ locale === "zh" ? "English" : locale === "en" ? "Tiếng Việt" : "简体中文" }}
      </el-button>
      <el-tag type="info" effect="plain">
        <el-icon style="vertical-align: -2px; margin-right: 4px"><User /></el-icon>
        {{ user.username }}
      </el-tag>
      <el-button text type="danger" :icon="SwitchButton" @click="$emit('logout')">{{ t("nav.logout") }}</el-button>
    </div>
  </el-header>
</template>
