export type Category = "scent" | "tea" | "tableware" | "textile";
export type OrderStatus = "pending" | "shipped" | "done";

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

export interface CartLine {
  productId: string;
  qty: number;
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
