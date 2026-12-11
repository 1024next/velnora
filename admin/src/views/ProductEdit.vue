<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { ElButton, ElCard, ElMessage, ElRadioButton, ElRadioGroup } from "element-plus";
import { Upload } from "@element-plus/icons-vue";
import { api, categories, type Category, type Product } from "../api";
import { catText, L, t } from "../i18n";
import type { SeoPreviewLanguage } from "../domain/products";
import LocalizedField from "../components/LocalizedField.vue";

const props = defineProps<{ productId: string; featuredCount: number }>();
const emit = defineEmits<{ cancel: []; saved: [] }>();
const isNew = computed(() => props.productId === "new");
const loading = ref(false);
const saving = ref(false);

const draft = reactive({
  id: "",
  name: "",
  category: "scent" as Category,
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
  nameVi: "",
  seriesVi: "",
  summaryVi: "",
  noteVi: "",
  seoTitle: "",
  seoDescription: "",
  seoKeywords: "",
  seoTitleEn: "",
  seoDescriptionEn: "",
  seoKeywordsEn: "",
  seoTitleVi: "",
  seoDescriptionVi: "",
  seoKeywordsVi: "",
});
const newImageUrl = ref("");
const seoPreviewLang = ref<SeoPreviewLanguage>("zh");
const featuredLimitReached = computed(() => !draft.featured && props.featuredCount >= 5);

function fill(product?: Product) {
  draft.id = product?.id ?? "";
  draft.name = product?.name ?? "";
  draft.category = product?.category ?? "scent";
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
  draft.nameVi = product?.nameVi ?? "";
  draft.seriesVi = product?.seriesVi ?? "";
  draft.summaryVi = product?.summaryVi ?? "";
  draft.noteVi = product?.noteVi ?? "";
  draft.seoTitle = product?.seoTitle ?? "";
  draft.seoDescription = product?.seoDescription ?? "";
  draft.seoKeywords = product?.seoKeywords ?? "";
  draft.seoTitleEn = product?.seoTitleEn ?? "";
  draft.seoDescriptionEn = product?.seoDescriptionEn ?? "";
  draft.seoKeywordsEn = product?.seoKeywordsEn ?? "";
  draft.seoTitleVi = product?.seoTitleVi ?? "";
  draft.seoDescriptionVi = product?.seoDescriptionVi ?? "";
  draft.seoKeywordsVi = product?.seoKeywordsVi ?? "";
}

const catEnMap: Record<Category, string> = {
  scent: "Incense & Moxa",
  tea: "Tea & Drinks",
  tableware: "Tea & Incense Ware",
  textile: "Home Textiles",
};

const catViMap: Record<Category, string> = {
  scent: "Hương và ngải cứu",
  tea: "Trà và đồ uống",
  tableware: "Đồ trà và đồ hương",
  textile: "Vải vóc và đồ gia dụng",
};

const previewTitle = computed(() => {
  if (seoPreviewLang.value === "vi") {
    const base = draft.seoTitleVi.trim() || [draft.nameVi.trim() || draft.name.trim(), draft.seriesVi.trim() || catViMap[draft.category]].filter(Boolean).join(" · ");
    return base ? `${base} — Velnora` : "Sản phẩm Velnora";
  }
  if (seoPreviewLang.value === "en") {
    const base = draft.seoTitleEn.trim() || [draft.nameEn.trim() || draft.name.trim(), draft.seriesEn.trim() || catEnMap[draft.category]].filter(Boolean).join(" · ");
    return base ? `${base} — Velnora` : "Velnora Product";
  }
  const catLabel = categories.find((c) => c.id === draft.category)?.label ?? "";
  const base = draft.seoTitle.trim() || [draft.name.trim(), draft.series.trim() || catLabel].filter(Boolean).join(" · ");
  return base ? `${base} — Velnora` : "Velnora 商品详情";
});

const previewDesc = computed(() => {
  if (seoPreviewLang.value === "vi") {
    return (
      draft.seoDescriptionVi.trim() ||
      [draft.summaryVi.trim(), draft.noteVi.trim(), draft.spec.trim()].filter(Boolean).join(" · ") ||
      "Hương thơm và đồ thủ công được Velnora tuyển chọn."
    );
  }
  if (seoPreviewLang.value === "en") {
    return (
      draft.seoDescriptionEn.trim() ||
      [draft.summaryEn.trim(), draft.noteEn.trim(), draft.spec.trim()].filter(Boolean).join(" · ") ||
      "Fragrance & handcrafted home objects curated by Velnora."
    );
  }
  return (
    draft.seoDescription.trim() ||
    [draft.summary.trim(), draft.note.trim(), draft.scent.trim(), draft.spec.trim()].filter(Boolean).join(" · ") ||
    "Velnora 甄选香氛、茶与饮、手作器物、织物与家居好物。"
  );
});

const previewUrl = computed(() => {
  const pid = isNew.value ? draft.id.trim() || "1001" : props.productId || "1001";
  return `https://velnorashop.duckdns.org/product/${pid}`;
});

function autoGenerateSeo() {
  const catLabel = categories.find((c) => c.id === draft.category)?.label ?? "";
  const catEn = catEnMap[draft.category];
  if (draft.name.trim()) {
    draft.seoTitle = [draft.name.trim(), draft.series.trim() || catLabel, "Velnora"].filter(Boolean).join(" - ");
    draft.seoDescription = [
      draft.name.trim(),
      draft.summary.trim(),
      draft.note.trim(),
      draft.scent.trim() ? `香调：${draft.scent.trim()}` : "",
      draft.spec.trim() ? `规格：${draft.spec.trim()}` : "",
      draft.origin.trim() ? `产地：${draft.origin.trim()}` : "",
    ]
      .filter(Boolean)
      .join("，")
      .slice(0, 155);
    draft.seoKeywords = [draft.name.trim(), catLabel, draft.series.trim(), draft.scent.trim(), draft.origin.trim(), "Velnora"]
      .filter(Boolean)
      .join(", ");
  }
  const enName = draft.nameEn.trim() || draft.name.trim();
  if (enName) {
    draft.seoTitleEn = [enName, draft.seriesEn.trim() || catEn, "Velnora"].filter(Boolean).join(" - ");
    draft.seoDescriptionEn = [enName, draft.summaryEn.trim() || draft.summary.trim(), draft.noteEn.trim() || draft.note.trim(), "Worldwide shipping at Velnora."]
      .filter(Boolean)
      .join(". ")
      .slice(0, 155);
    draft.seoKeywordsEn = [enName, catEn, draft.seriesEn.trim(), "Velnora", "handcrafted"].filter(Boolean).join(", ");
  }
  const viName = draft.nameVi.trim();
  if (viName) {
    draft.seoTitleVi = [viName, draft.seriesVi.trim() || catViMap[draft.category], "Velnora"].filter(Boolean).join(" - ");
    draft.seoDescriptionVi = [viName, draft.summaryVi.trim(), draft.noteVi.trim(), "Giao hàng quốc tế tại Velnora."]
      .filter(Boolean)
      .join(". ")
      .slice(0, 320);
    draft.seoKeywordsVi = [viName, catViMap[draft.category], draft.seriesVi.trim(), "Velnora", "thủ công"].filter(Boolean).join(", ");
  }
  ElMessage.success(L("已根据商品信息生成 SEO 内容", "SEO metadata generated from product info"));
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
    const product = products.find((item) => item.id === props.productId);
    if (!product) {
      ElMessage.error(L("没有这件商品", "Product not found"));
      emit("cancel");
      return;
    }
    fill(product);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("没有读到商品", "Failed to load product"));
  } finally {
    loading.value = false;
  }
}

watch(() => props.productId, load, { immediate: true });

async function save() {
  const missingNameLanguage = !draft.name.trim() || !draft.nameEn.trim() || !draft.nameVi.trim();
  if (missingNameLanguage) {
    ElMessage.warning(L("请填写中文、英文和越南语商品名称", "Enter the product name in Chinese, English, and Vietnamese"));
    return;
  }
  if (isNew.value && draft.id.trim() && !/^\d{1,12}$/.test(draft.id.trim())) {
    ElMessage.warning(L("编号只支持纯数字", "The product ID must contain digits only"));
    return;
  }
  const category = categories.find((item) => item.id === draft.category);
  const payload: Product = {
    id: isNew.value ? draft.id.trim() : props.productId,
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
    nameVi: draft.nameVi.trim(),
    seriesVi: draft.seriesVi.trim(),
    summaryVi: draft.summaryVi.trim(),
    noteVi: draft.noteVi.trim(),
    seoTitle: draft.seoTitle.trim(),
    seoDescription: draft.seoDescription.trim(),
    seoKeywords: draft.seoKeywords.trim(),
    seoTitleEn: draft.seoTitleEn.trim(),
    seoDescriptionEn: draft.seoDescriptionEn.trim(),
    seoKeywordsEn: draft.seoKeywordsEn.trim(),
    seoTitleVi: draft.seoTitleVi.trim(),
    seoDescriptionVi: draft.seoDescriptionVi.trim(),
    seoKeywordsVi: draft.seoKeywordsVi.trim(),
  };

  saving.value = true;
  try {
    await api.saveProduct(payload, isNew.value);
    ElMessage.success(L("保存成功", "Product saved"));
    emit("saved");
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : L("保存失败", "Save failed"));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-card class="product-edit-card" shadow="never" v-loading="loading">
    <template #header>
      <div style="display: flex; align-items: center; justify-content: space-between">
        <strong class="product-edit-title">{{ isNew ? t("product.new") : `${t("product.edit")}：${draft.name}` }}</strong>
        <div class="product-edit-actions">
          <el-button :disabled="saving" @click="emit('cancel')">{{ L("取消", "Cancel") }}</el-button>
          <el-button type="primary" :loading="saving" @click="save">{{ t("product.save") }}</el-button>
        </div>
      </div>
    </template>

    <el-form label-position="top" @submit.prevent="save">
      <div class="form-grid">
        <LocalizedField
          label="商品名称"
          required
          :zh="draft.name"
          :en="draft.nameEn"
          :vi="draft.nameVi"
          :placeholder="{ zh: '例如：暮山线香', en: 'e.g. Dusk Incense', vi: 'Ví dụ: Nhang hoàng hôn' }"
          @update:zh="draft.name = $event"
          @update:en="draft.nameEn = $event"
          @update:vi="draft.nameVi = $event"
        />
        <el-form-item label="分类" required>
          <el-select v-model="draft.category" style="width: 100%">
            <el-option v-for="item in categories" :key="item.id" :label="catText(item.id)" :value="item.id" />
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
        <LocalizedField
          label="系列"
          :zh="draft.series"
          :en="draft.seriesEn"
          :vi="draft.seriesVi"
          :placeholder="{ zh: '例如：暮色系列', en: 'e.g. Dusk Collection', vi: 'Ví dụ: Bộ sưu tập hoàng hôn' }"
          @update:zh="draft.series = $event"
          @update:en="draft.seriesEn = $event"
          @update:vi="draft.seriesVi = $event"
        />
        <LocalizedField
          label="一句话描述"
          multiline
          :zh="draft.summary"
          :en="draft.summaryEn"
          :vi="draft.summaryVi"
          :placeholder="{ zh: '例如：六个黄昏', en: 'A short product description', vi: 'Mô tả ngắn về sản phẩm' }"
          @update:zh="draft.summary = $event"
          @update:en="draft.summaryEn = $event"
          @update:vi="draft.summaryVi = $event"
        />
        <LocalizedField
          label="补充备注"
          multiline
          :zh="draft.note"
          :en="draft.noteEn"
          :vi="draft.noteVi"
          :placeholder="{ zh: '例如：雪松与暖琥珀', en: 'Studio notes or material details', vi: 'Ghi chú về chất liệu hoặc sản phẩm' }"
          @update:zh="draft.note = $event"
          @update:en="draft.noteEn = $event"
          @update:vi="draft.noteVi = $event"
        />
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

      <el-form-item :label="L('首页主推（最多 5 件）', 'Feature on Home (up to 5)')">
        <el-switch v-model="draft.featured" :disabled="featuredLimitReached" :active-text="L('已启用', 'On')" :inactive-text="L('未启用', 'Off')" />
        <el-text v-if="featuredLimitReached" type="warning" style="margin-left: 10px">
          {{ L("已达到 5 件主推上限，请先取消其他商品的主推。", "Five products are already featured. Unfeature one to add another.") }}
        </el-text>
      </el-form-item>

      <el-divider content-position="left">
        <div style="display: flex; align-items: center; gap: 12px">
          <span>{{ t("product.seoSection") }}</span>
          <el-button size="small" type="primary" plain @click="autoGenerateSeo">{{ t("product.seoAuto") }}</el-button>
        </div>
      </el-divider>

      <div style="margin-bottom: 18px; padding: 14px 16px; border: 1px solid #e5e7eb; border-radius: 10px; background: #fafafa">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px">
          <span style="font-size: 12px; font-weight: 600; color: #6b7280">{{ t("product.seoPreview") }}</span>
          <el-radio-group v-model="seoPreviewLang" size="small">
            <el-radio-button value="zh">中文</el-radio-button>
            <el-radio-button value="en">English</el-radio-button>
            <el-radio-button value="vi">Tiếng Việt</el-radio-button>
          </el-radio-group>
        </div>
        <div style="font-size: 12px; color: #202124; margin-bottom: 2px">{{ previewUrl }}</div>
        <div style="font-size: 18px; color: #1a0dab; font-weight: 500; line-height: 1.3; margin-bottom: 4px">
          {{ previewTitle }}
        </div>
        <div style="font-size: 13px; color: #4d5156; line-height: 1.5">
          {{ previewDesc }}
        </div>
      </div>

      <div class="form-grid seo-fields-grid">
        <LocalizedField
          :label="t('product.seoTitle')"
          :zh="draft.seoTitle"
          :en="draft.seoTitleEn"
          :vi="draft.seoTitleVi"
          :max-length="160"
          show-word-limit
          :placeholder="{ zh: '留空则自动使用商品名称 + 分类', en: 'e.g. Dusk Incense - Handmade Cedar Incense | Velnora', vi: 'Ví dụ: Hương trầm thủ công — Velnora' }"
          @update:zh="draft.seoTitle = $event"
          @update:en="draft.seoTitleEn = $event"
          @update:vi="draft.seoTitleVi = $event"
        />
        <LocalizedField
          :label="t('product.seoKeywords')"
          :zh="draft.seoKeywords"
          :en="draft.seoKeywordsEn"
          :vi="draft.seoKeywordsVi"
          :max-length="255"
          :placeholder="{ zh: '逗号分隔关键词', en: 'Comma-separated keywords', vi: 'Từ khóa, phân cách bằng dấu phẩy' }"
          @update:zh="draft.seoKeywords = $event"
          @update:en="draft.seoKeywordsEn = $event"
          @update:vi="draft.seoKeywordsVi = $event"
        />
        <LocalizedField
          :label="t('product.seoDesc')"
          multiline
          :zh="draft.seoDescription"
          :en="draft.seoDescriptionEn"
          :vi="draft.seoDescriptionVi"
          :max-length="320"
          show-word-limit
          :placeholder="{ zh: '建议 80~160 字，留空则根据商品信息自动生成', en: 'Concise meta description for Google and social sharing', vi: 'Mô tả ngắn cho Google và mạng xã hội' }"
          @update:zh="draft.seoDescription = $event"
          @update:en="draft.seoDescriptionEn = $event"
          @update:vi="draft.seoDescriptionVi = $event"
        />
      </div>
    </el-form>
  </el-card>
</template>
