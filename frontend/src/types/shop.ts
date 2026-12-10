export type {
  Catalog,
  Category,
  Contact,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductPageResult,
  Review,
  Shop,
  SupportMessage,
  SupportThread,
  Week,
} from "../../../shared/api-contracts";

export interface CartLine {
  productId: string;
  qty: number;
}

export interface Address {
  name: string;
  phone: string;
  address: string;
}

export interface CustomerUser {
  id: number;
  phone: string;
  nickname: string;
}
