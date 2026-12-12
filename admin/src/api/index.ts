import { adminAuthApi } from "./auth";
import { adminCatalogApi } from "./catalog";
import { adminOrdersApi } from "./orders";
import { adminProductsApi } from "./products";
import { adminReviewsApi } from "./reviews";
import { adminReportsApi } from "./reports";
import { adminSupportApi } from "./support";
import { adminUsersApi } from "./users";
import { adminCampaignsApi } from "./campaigns";

export { ApiError, getToken, setToken } from "./client";
export { categories } from "./types";
export type {
  AdminUser,
  AdminRole,
  OperationsReport,
  AdminAuditLog,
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
  SentNotification,
  NotificationRecipient,
  InventoryMovement,
  CouponCampaign,
} from "./types";

// Stable facade used by the views; each endpoint is implemented in its domain module.
export const api = {
  login: adminAuthApi.login,
  register: adminAuthApi.register,
  logout: adminAuthApi.logout,
  me: adminAuthApi.me,
  users: adminUsersApi.list,
  updateAdminRole: adminUsersApi.updateAdminRole,
  customers: adminUsersApi.customers,
  updateCustomer: adminUsersApi.updateCustomer,
  customerActivity: adminUsersApi.activity,
  sendNotification: adminUsersApi.sendNotification,
  notificationHistory: adminUsersApi.notificationHistory,
  notificationRecipients: adminUsersApi.notificationRecipients,
  catalog: adminCatalogApi.get,
  updateShop: adminCatalogApi.updateShop,
  products: adminProductsApi.list,
  inventoryMovements: adminProductsApi.movements,
  orders: adminOrdersApi.list,
  saveProduct: adminProductsApi.save,
  deleteProduct: adminProductsApi.remove,
  updateOrder: adminOrdersApi.updateStatus,
  reviewReturn: adminOrdersApi.reviewReturn,
  reviews: adminReviewsApi.list,
  deleteReview: adminReviewsApi.remove,
  moderateReview: adminReviewsApi.moderate,
  operationsReport: adminReportsApi.operations,
  auditLogs: adminReportsApi.auditLogs,
  supportThreads: adminSupportApi.threads,
  supportMessages: adminSupportApi.messages,
  replySupport: adminSupportApi.reply,
  uploadImage: adminProductsApi.uploadImage,
  welcomeCampaign: adminCampaignsApi.welcome,
  saveWelcomeCampaign: adminCampaignsApi.saveWelcome,
};
