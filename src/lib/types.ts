export type Audience = "women" | "men" | "kids";

export interface Category {
  slug: string;
  audience: Audience;
  name: string;
}

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  audience: Audience;
  category: string;
  price: number;
  compareAt?: number;
  currency: string;
  description: string;
  material: string;
  fit: string;
  images: string[];
  variants: ProductVariant[];
  rating: number;
  reviewCount: number;
  badges?: ("new" | "sale" | "bestseller")[];
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
}

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
}

export interface Review {
  id: string;
  productId: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  images?: string[];
  status?: "pending" | "approved" | "rejected";
  userId?: string;
  orderId?: string;
}
