export type Category = "scent" | "tea" | "tableware" | "textile";
export type OrderStatus = "pending" | "shipped" | "done" | "cancelled";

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
  products: Product[];
}

export interface ProductPageResult {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface Contact {
  name: string;
  phone: string;
  address: string;
  note?: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  unit: string;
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
  discountAmount?: number;
  couponId?: number;
  contact: Contact;
}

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
  couponId?: number;
}

export interface UserCoupon {
  id: number;
  campaignCode: string;
  titleZh: string;
  titleEn: string;
  titleVi: string;
  minimumSpend: number;
  discountAmount: number;
  expiresAt?: string;
  status: string;
}

export interface Review {
  id: number;
  productId: string;
  author: string;
  rating: number;
  content: string;
  createdAt: string;
}

export interface SupportMessage {
  id: number;
  sessionId: string;
  customerName: string;
  sender: "user" | "agent";
  content: string;
  createdAt: string;
}

export interface CartLine {
  productId: string;
  qty: number;
  image?: string;
}

export interface Address {
  id?: string;
  name: string;
  phone: string;
  address: string;
  default?: boolean;
}

export interface Notice {
  id: string;
  titleZh: string;
  titleEn: string;
  titleVi: string;
  bodyZh: string;
  bodyEn: string;
  bodyVi: string;
  link: string;
  read: boolean;
  createdAt: string;
}

export interface CustomerUser {
  id: number;
  phone: string;
  nickname: string;
}
