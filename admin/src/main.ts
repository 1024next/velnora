import { createApp } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import ElementPlus from "element-plus";
import zhCn from "element-plus/es/locale/lang/zh-cn";
import "element-plus/dist/index.css";
import App from "./App.vue";
import Admins from "./views/Admins.vue";
import Customers from "./views/Customers.vue";
import Dashboard from "./views/Dashboard.vue";
import Orders from "./views/Orders.vue";
import Products from "./views/Products.vue";
import Reviews from "./views/Reviews.vue";
import Settings from "./views/Settings.vue";
import Support from "./views/Support.vue";
import "./styles.css";

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", redirect: "/dashboard" },
    { path: "/dashboard", component: Dashboard, meta: { title: "数据概览" } },
    { path: "/products", component: Products, meta: { title: "商品管理" } },
    { path: "/products/new", redirect: { path: "/products", query: { edit: "new" } } },
    { path: "/products/:id", redirect: (to) => ({ path: "/products", query: { edit: String(to.params.id) } }) },
    { path: "/orders", component: Orders, meta: { title: "订单管理" } },
    { path: "/reviews", component: Reviews, meta: { title: "评价管理" } },
    { path: "/support", component: Support, meta: { title: "客服消息" } },
    { path: "/customers", component: Customers, meta: { title: "客户列表" } },
    { path: "/settings", component: Settings, meta: { title: "店铺设置" } },
    { path: "/admins", component: Admins, meta: { title: "管理员账号" } },
  ],
});

createApp(App).use(router).use(ElementPlus, { locale: zhCn }).mount("#app");
