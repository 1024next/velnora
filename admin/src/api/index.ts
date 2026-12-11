import { adminAuthApi } from "./auth";
import { adminCatalogApi } from "./catalog";
import { adminOrdersApi } from "./orders";
import { adminProductsApi } from "./products";
import { adminReviewsApi } from "./reviews";
import { adminSupportApi } from "./support";
import { adminUsersApi } from "./users";

export { ApiError, getToken, setToken } from "./client";
export { categories } from "./types";
export type {
  AdminUser,
  AuthResponse,
  CustomerAccount,
  CustomerActivity,
  Catalog,
  Category,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  Review,
  Shop,
  SupportMessage,
  SupportThread,
  SendNotificationInput,
  SendNotificationResult,
} from "./types";

// Stable facade used by the views; each endpoint is implemented in its domain module.
export const api = {
  login: adminAuthApi.login,
  register: adminAuthApi.register,
  logout: adminAuthApi.logout,
  me: adminAuthApi.me,
  users: adminUsersApi.list,
  customers: adminUsersApi.customers,
  updateCustomer: adminUsersApi.updateCustomer,
  customerActivity: adminUsersApi.activity,
  sendNotification: adminUsersApi.sendNotification,
  catalog: adminCatalogApi.get,
  updateShop: adminCatalogApi.updateShop,
  products: adminProductsApi.list,
  orders: adminOrdersApi.list,
  saveProduct: adminProductsApi.save,
  deleteProduct: adminProductsApi.remove,
  updateOrder: adminOrdersApi.updateStatus,
  reviewReturn: adminOrdersApi.reviewReturn,
  reviews: adminReviewsApi.list,
  deleteReview: adminReviewsApi.remove,
  supportThreads: adminSupportApi.threads,
  supportMessages: adminSupportApi.messages,
  replySupport: adminSupportApi.reply,
  uploadImage: adminProductsApi.uploadImage,
};
