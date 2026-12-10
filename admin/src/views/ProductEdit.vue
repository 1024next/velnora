<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { ArrowLeft, Upload } from "@element-plus/icons-vue";
import { api, categories, type Category, type Product } from "../api";
import { L, t } from "../i18n";

const route = useRoute();
const router = useRouter();
const isNew = computed(() => route.params.id === "new");
const loading = ref(false);
const saving = ref(false);

const draft = reactive({
  id: "",
  name: "",
  category: "incense" as Category,
  price: 0,
  unit: "件",
  series: "",
  summary: "",
  note: "",
  spec: "",
  origin: "",
  scent: "",
  stock: 0,
  burn: "",
  featured: false,
  pairsWith: "",
  image: "",
  images: [] as string[],
  nameEn: "",
  seriesEn: "",
  summaryEn: "",
  noteEn: "",
});
const newImageUrl = ref("");

function fill(product?: Product) {
  draft.id = product?.id ?? "";
  draft.name = product?.name ?? "";
  draft.category = product?.category ?? "incense";
  draft.price = product?.price ?? 0;
  draft.unit = product?.unit ?? "件";
  draft.series = product?.series ?? "";
  draft.summary = product?.summary ?? "";
  draft.note = product?.note ?? "";
  draft.spec = product?.spec ?? "";
  draft.origin = product?.origin ?? "";
  draft.scent = product?.scent ?? "";
  draft.stock = product?.stock ?? 0;
  draft.burn = product?.burn ?? "";
  draft.featured = Boolean(product?.featured);
  draft.pairsWith = product?.pairsWith ?? "";
  const imgs = product?.images?.length ? [...product.images] : product?.image ? [product.image] : [];
  draft.images = imgs;
  draft.image = imgs[0] ?? "";
  draft.nameEn = product?.nameEn ?? "";
  draft.seriesEn = product?.seriesEn ?? "";
  draft.summaryEn = product?.summaryEn ?? "";
  draft.noteEn = product?.noteEn ?? "";
}

function addImage() {
  const url = newImageUrl.value.trim();
  if (!url) return;
  if (!draft.images.includes(url)) {
    draft.images.push(url);
    draft.image = draft.images[0] ?? "";
  }
  newImageUrl.value = "";
}

function setCover(idx: number) {
  const [picked] = draft.images.splice(idx, 1);
  if (picked) {
    draft.images.unshift(picked);
    draft.image = picked;
  }
}

function removeImage(idx: number) {
  draft.images.splice(idx, 1);
  draft.image = draft.images[0] ?? "";
}

const uploading = ref(false);
async function handleUpload(option: { file: File }) {
  uploading.value = true;
  try {
    const { url } = await api.uploadImage(option.file);
    if (!draft.images.includes(url)) {
      draft.images.push(url);
      draft.image = draft.images[0] ?? "";
    }
    ElMessage.success(L("图片上传成功", "Image uploaded"));
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : L("上传失败", "Upload failed"));
  } finally {
    uploading.value = false;
  }
}

async function load() {
  if (isNew.value) {
    fill();
    return;
  }
  loading.value = true;
  try {
    const products = await api.products();
    const product = products.find((item) => item.id === route.params.id);
    if (!product) {
      ElMessage.error("没有这件商品");
      router.push("/products");
      return;
    }
    fill(product);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : "没有读到商品");
  } finally {
    loading.value = false;
  }
}

watch(() => route.params.id, load, { immediate: true });

async function save() {
  if (!draft.name.trim()) {
    ElMessage.warning("请填写商品名称");
    return;
  }
  if (isNew.value && draft.id.trim() && !/^\d{1,12}$/.test(draft.id.trim())) {
    ElMessage.warning("编号只支持纯数字");
    return;
  }
  const category = categories.find((item) => item.id === draft.category);
  const payload: Product = {
    id: isNew.value ? draft.id.trim() : String(route.params.id),
    name: draft.name.trim(),
    category: draft.category,
    categoryLabel: category?.label ?? "",
    price: Math.max(0, Math.round(draft.price)),
    unit: draft.unit.trim() || "件",
    series: draft.series.trim(),
    summary: draft.summary.trim(),
    note: draft.note.trim(),
    spec: draft.spec.trim(),
    origin: draft.origin.trim(),
    scent: draft.scent.trim(),
    stock: Math.max(0, Math.round(draft.stock)),
    burn: draft.burn.trim(),
    featured: draft.featured,
    pairsWith: draft.pairsWith.trim(),
    image: draft.images[0] ?? "",
    images: [...draft.images],
    nameEn: draft.nameEn.trim(),
    seriesEn: draft.seriesEn.trim(),
    summaryEn: draft.summaryEn.trim(),
    noteEn: draft.noteEn.trim(),
  };

  saving.value = true;
  try {
    await api.saveProduct(payload, isNew.value);
    ElMessage.success("保存成功");
    router.push("/products");
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : "保存失败");
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-card shadow="never" v-loading="loading">
    <template #header>
      <div style="display: flex; align-items: center; justify-content: space-between">
        <div style="display: flex; align-items: center; gap: 10px">
          <el-button :icon="ArrowLeft" text @click="router.push('/products')">{{ t("product.back") }}</el-button>
          <strong>{{ isNew ? t("product.new") : `${t("product.edit")}：${draft.name}` }}</strong>
        </div>
        <el-button type="primary" :loading="saving" @click="save">{{ t("product.save") }}</el-button>
      </div>
    </template>

    <el-form label-position="top" @submit.prevent="save">
      <div class="form-grid">
        <el-form-item label="商品名称" required>
          <el-input v-model="draft.name" placeholder="例如：暮山线香" />
        </el-form-item>
        <el-form-item label="分类" required>
          <el-select v-model="draft.category" style="width: 100%">
            <el-option v-for="item in categories" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="价格（元）" required>
          <el-input-number v-model="draft.price" :min="0" :step="10" style="width: 100%" />
        </el-form-item>
        <el-form-item label="库存" required>
          <el-input-number v-model="draft.stock" :min="0" :step="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单位">
          <el-input v-model="draft.unit" placeholder="盒 / 瓶 / 只 / 条" />
        </el-form-item>
        <el-form-item label="系列">
          <el-input v-model="draft.series" placeholder="例如：暮色系列" />
        </el-form-item>
        <el-form-item label="一句话描述">
          <el-input v-model="draft.summary" placeholder="例如：六个黄昏" />
        </el-form-item>
        <el-form-item label="补充备注">
          <el-input v-model="draft.note" placeholder="例如：雪松与暖琥珀" />
        </el-form-item>
        <el-form-item label="规格">
          <el-input v-model="draft.spec" placeholder="例如：40 支 / 盒" />
        </el-form-item>
        <el-form-item label="产地">
          <el-input v-model="draft.origin" placeholder="例如：杭州" />
        </el-form-item>
        <el-form-item label="香调（选填）">
          <el-input v-model="draft.scent" placeholder="选填" />
        </el-form-item>
        <el-form-item label="燃烧时长（选填）">
          <el-input v-model="draft.burn" placeholder="选填" />
        </el-form-item>
        <el-form-item label="搭配商品 ID（选填）">
          <el-input v-model="draft.pairsWith" placeholder="例如：1026" />
        </el-form-item>
        <el-form-item v-if="isNew" label="自定义编号（留空自动生成）">
          <el-input v-model="draft.id" placeholder="纯数字，留空自动递增生成" />
        </el-form-item>
      </div>

      <el-divider content-position="left">{{ t("product.i18nSection") }}</el-divider>
      <div class="form-grid">
        <el-form-item :label="t('product.nameEn')">
          <el-input v-model="draft.nameEn" placeholder="e.g. Dusk Incense" />
        </el-form-item>
        <el-form-item :label="t('product.seriesEn')">
          <el-input v-model="draft.seriesEn" placeholder="e.g. Dusk Collection" />
        </el-form-item>
        <el-form-item :label="t('product.summaryEn')">
          <el-input v-model="draft.summaryEn" placeholder="Short English summary" />
        </el-form-item>
        <el-form-item :label="t('product.noteEn')">
          <el-input v-model="draft.noteEn" placeholder="English studio note" />
        </el-form-item>
      </div>

      <el-form-item :label="`${t('product.image')}（${draft.images.length} 张，第一张为主图）`">
        <div style="display: flex; gap: 8px; width: 100%; max-width: 660px; flex-wrap: wrap">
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
            v-model="newImageUrl"
            style="flex: 1; min-width: 220px"
            :placeholder="L('或粘贴图片 URL，如 https://...', 'Or paste image URL...')"
            @keyup.enter="addImage"
          />
          <el-button @click="addImage">{{ L("添加链接", "Add URL") }}</el-button>
        </div>
        <div v-if="draft.images.length > 0" style="display: flex; gap: 12px; flex-wrap: wrap; margin-top: 12px">
          <div
            v-for="(url, idx) in draft.images"
            :key="url"
            style="width: 120px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 6px; background: #fff"
          >
            <el-image
              :src="url"
              :preview-src-list="draft.images"
              :initial-index="idx"
              preview-teleported
              fit="cover"
              style="width: 106px; height: 86px; border-radius: 6px; display: block"
            />
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px">
              <el-tag v-if="idx === 0" size="small" type="warning">主图</el-tag>
              <el-button v-else link type="primary" size="small" @click="setCover(idx)">设为主图</el-button>
              <el-button link type="danger" size="small" @click="removeImage(idx)">删除</el-button>
            </div>
          </div>
        </div>
      </el-form-item>

      <el-form-item label="设为首页今日一件">
        <el-switch v-model="draft.featured" active-text="是（首页主推展示）" inactive-text="否" />
      </el-form-item>
    </el-form>
  </el-card>
</template>
