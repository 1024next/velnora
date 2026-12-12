<script setup lang="ts">
import { ref } from "vue";
import { ElButton, ElMessage } from "element-plus";
import { Upload } from "@element-plus/icons-vue";
import { api } from "../api";
import { L, t } from "../i18n";

const props = defineProps<{ images: string[] }>();
const emit = defineEmits<{ "update:images": [images: string[]] }>();
const imageUrl = ref("");
const uploading = ref(false);

function addImage() {
  const url = imageUrl.value.trim();
  if (!url) return;
  if (!props.images.includes(url)) emit("update:images", [...props.images, url]);
  imageUrl.value = "";
}

function setCover(index: number) {
  const images = [...props.images];
  const [picked] = images.splice(index, 1);
  if (picked) emit("update:images", [picked, ...images]);
}

function removeImage(index: number) {
  emit("update:images", props.images.filter((_, current) => current !== index));
}

async function handleUpload(option: { file: File }) {
  uploading.value = true;
  try {
    const { url } = await api.uploadImage(option.file);
    if (!props.images.includes(url)) emit("update:images", [...props.images, url]);
    ElMessage.success(L("图片上传成功", "Image uploaded"));
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : L("上传失败", "Upload failed"));
  } finally {
    uploading.value = false;
  }
}
</script>

<template>
  <el-form-item :label="`${t('product.image')}（${images.length} 张，第一张为主图）`">
    <div class="product-image-field">
      <el-upload
        :show-file-list="false"
        :http-request="handleUpload"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
      >
        <el-button type="primary" plain :icon="Upload" :loading="uploading">
          {{ L("上传本地图片", "Upload Image") }}
        </el-button>
      </el-upload>
      <el-input
        v-model="imageUrl"
        class="product-image-url"
        :placeholder="L('或粘贴图片 URL，如 https://...', 'Or paste image URL...')"
        @keyup.enter="addImage"
      />
      <el-button @click="addImage">{{ L("添加链接", "Add URL") }}</el-button>
    </div>
    <div v-if="images.length" class="product-image-list">
      <div v-for="(url, index) in images" :key="url" class="product-image-item">
        <el-image
          :src="url"
          :preview-src-list="images"
          :initial-index="index"
          preview-teleported
          fit="cover"
          class="product-image-preview"
        />
        <div class="product-image-actions">
          <el-tag v-if="index === 0" size="small" type="warning">主图</el-tag>
          <el-button v-else link type="primary" size="small" @click="setCover(index)">设为主图</el-button>
          <el-button link type="danger" size="small" @click="removeImage(index)">删除</el-button>
        </div>
      </div>
    </div>
  </el-form-item>
</template>

<style scoped>
.product-image-field { display: flex; gap: 8px; width: 100%; max-width: 660px; flex-wrap: wrap; }
.product-image-url { flex: 1; min-width: 220px; }
.product-image-list { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 12px; }
.product-image-item { width: 120px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 6px; background: #fff; }
.product-image-preview { width: 106px; height: 86px; border-radius: 6px; display: block; }
.product-image-actions { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; }
</style>
