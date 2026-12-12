import { createApp } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import {
  ElAlert,
  ElAside,
  ElButton,
  ElCard,
  ElCol,
  ElConfigProvider,
  ElContainer,
  ElDescriptions,
  ElDescriptionsItem,
  ElDialog,
  ElDivider,
  ElDrawer,
  ElForm,
  ElFormItem,
  ElHeader,
  ElIcon,
  ElImage,
  ElInput,
  ElInputNumber,
  ElLink,
  ElLoading,
  ElMain,
  ElMenu,
  ElMenuItem,
  ElOption,
  ElPagination,
  ElPopconfirm,
  ElRadioButton,
  ElRadioGroup,
  ElRate,
  ElRow,
  ElSelect,
  ElStatistic,
  ElSwitch,
  ElTabPane,
  ElTable,
  ElTableColumn,
  ElTabs,
  ElTag,
  ElText,
  ElUpload,
} from "element-plus";
import "element-plus/dist/index.css";
import App from "./App.vue";
import "./styles.css";

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", redirect: "/dashboard" },
    { path: "/dashboard", component: () => import("./views/Dashboard.vue"), meta: { title: "数据概览" } },
    { path: "/products", component: () => import("./views/Products.vue"), meta: { title: "商品管理" } },
    { path: "/campaigns", component: () => import("./views/Campaigns.vue"), meta: { title: "活动管理" } },
    { path: "/products/new", redirect: { path: "/products", query: { edit: "new" } } },
    { path: "/products/:id", redirect: (to) => ({ path: "/products", query: { edit: String(to.params.id) } }) },
    { path: "/orders", component: () => import("./views/Orders.vue"), meta: { title: "订单管理" } },
    { path: "/reviews", component: () => import("./views/Reviews.vue"), meta: { title: "评价管理" } },
    { path: "/support", component: () => import("./views/Support.vue"), meta: { title: "客服消息" } },
    { path: "/customers", component: () => import("./views/Customers.vue"), meta: { title: "客户列表" } },
    { path: "/notifications", component: () => import("./views/Notifications.vue"), meta: { title: "通知发送" } },
    { path: "/reports", component: () => import("./views/Reports.vue"), meta: { title: "运营报表" } },
    { path: "/settings", component: () => import("./views/Settings.vue"), meta: { title: "店铺设置" } },
    { path: "/admins", component: () => import("./views/Admins.vue"), meta: { title: "管理员账号" } },
  ],
});

const app = createApp(App);
const components = [
  ElAlert, ElAside, ElButton, ElCard, ElCol, ElConfigProvider, ElContainer,
  ElDescriptions, ElDescriptionsItem, ElDialog, ElDivider, ElDrawer,
  ElForm, ElFormItem, ElHeader, ElIcon, ElImage, ElInput, ElInputNumber,
  ElLink, ElMain, ElMenu, ElMenuItem, ElOption, ElPagination, ElPopconfirm,
  ElRadioButton, ElRadioGroup, ElRate, ElRow, ElSelect, ElStatistic,
  ElSwitch, ElTabPane, ElTable, ElTableColumn, ElTabs, ElTag, ElText, ElUpload,
];
for (const component of components) app.use(component);
app.directive("loading", ElLoading.directive);
app.use(router).mount("#app");
