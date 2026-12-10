import type { Product } from "../types/shop";

const productsById = new Map<string, Product>();

export function rememberProducts(products: Product[]) {
  for (const product of products) {
    if (product?.id) productsById.set(product.id, product);
  }
}

export function rememberedProduct(id: string) {
  return productsById.get(id);
}
