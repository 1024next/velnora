export type Category = "scent" | "tea" | "tableware" | "textile";
export type OrderStatus = "pending" | "shipped" | "done" | "cancelled";

export interface CouponCampaign {
  activityId: number;
  code: string;
  titleZh: string;
  titleEn: string;
  titleVi: string;
  descriptionZh: string;
  descriptionEn: string;
  descriptionVi: string;
  minimumSpend: number;
  discountAmount: number;
  startsAt: string;
  endsAt?: string;
  active: boolean;
  claimed: boolean;
}

export interface Shop {
  name: string;
  place: string;
  address: string;
  hours: string;
  shipNote: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  siteUrl?: string;
}

export interface Week {
  values: number[];
  unit: string;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  categoryLabel: string;
  price: number;
  unit: string;
  series: string;
  summary: string;
  note: string;
  spec: string;
  origin: string;
  scent?: string;
  stock: number;
  stockReason?: string;
  burn?: string;
  featured?: boolean;
  pairsWith?: string;
  image?: string;
  images?: string[];
  nameEn?: string;
  summaryEn?: string;
  noteEn?: string;
  seriesEn?: string;
  nameVi?: string;
  summaryVi?: string;
  noteVi?: string;
  seriesVi?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  seoTitleEn?: string;
  seoDescriptionEn?: string;
  seoKeywordsEn?: string;
  seoTitleVi?: string;
  seoDescriptionVi?: string;
  seoKeywordsVi?: string;
}

export interface Catalog {
  shop: Shop;
  week: Week;
  products: Product[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  unit: string;
}

export interface Contact {
  name: string;
  phone: string;
  address: string;
  note?: string;
}

export interface Order {
  id: string;
  createdAt: string;
  status: OrderStatus;
  carrier?: string;
  trackingNumber?: string;
  cancelReason?: string;
  returnStatus?: "" | "requested" | "approved" | "rejected";
  returnReason?: string;
  items: OrderItem[];
  total: number;
  contact: Contact;
}

export interface Review {
  id: number;
  productId: string;
  author: string;
  rating: number;
  content: string;
  createdAt: string;
  status?: "visible" | "hidden";
  moderationReason?: string;
  moderatedBy?: string;
  moderatedAt?: string;
}

export interface SupportThread {
  sessionId: string;
  customerName: string;
  lastMessage: string;
  lastAt: string;
  count: number;
}

export interface SupportMessage {
  id: number;
  sessionId: string;
  customerName: string;
  sender: "user" | "agent";
  content: string;
  createdAt: string;
}

export interface AdminUser {
  id: number;
  username: string;
  role: "super_admin" | "admin" | "operator" | "support";
}

export type AdminRole = AdminUser["role"];
export interface OperationsReport {
  startDate: string; endDate: string;
  orderStatuses: Array<{ status: string; count: number; total: number }>;
  productSales: Array<{ productId: string; name: string; quantity: number; revenue: number }>;
  inventory: { changes: number; added: number; removed: number };
  afterSales: Array<{ status: string; count: number }>;
}
export interface AdminAuditLog {
  id: number; actorId: number; actorName: string; actorRole: string; action: string;
  targetType: string; targetId: string; reason: string; ip: string; createdAt: string;
}

export interface CustomerActivity {
  addresses: Array<{ id: string; name: string; phone: string; address: string; default?: boolean }>;
  favorites: Array<{ productId: string; name: string }>;
  cart: Array<{ productId: string; name: string; qty: number }>;
  notices: Array<{ id: string; titleZh: string; read: boolean }>;
}

export interface CustomerAccount {
  id: number;
  phone: string;
  nickname: string;
  deviceType: string;
  ip: string;
  ipLocation: string;
  registeredAt: string;
  lastLoginAt: string;
}

export interface SendNotificationInput {
  titleZh: string;
  titleEn: string;
  titleVi: string;
  bodyZh: string;
  bodyEn: string;
  bodyVi: string;
  link: string;
  allCustomers: boolean;
  customerIds: number[];
}

export interface SendNotificationResult {
  recipients: number;
}

export interface SentNotification extends SendNotificationInput {
  id: string;
  recipientCount: number;
  createdBy: string;
  createdAt: string;
}

export interface NotificationRecipient {
  id: number;
  nickname: string;
  phone: string;
}

export interface InventoryMovement {
  id: number;
  productId: string;
  productName: string;
  delta: number;
  stockBefore: number;
  stockAfter: number;
  reason: string;
  referenceType?: string;
  referenceId?: string;
  actorType: string;
  actorId: number;
  actorName: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: AdminUser;
}

export const categories: Array<{ id: Category; label: string }> = [
  { id: "scent", label: "香品与艾草" },
  { id: "tea", label: "茶叶与饮品" },
  { id: "tableware", label: "茶器与香具" },
  { id: "textile", label: "家居布艺" },
];
