export interface EcommerceProduct {
  id: string;
  clubId: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  inventory: number;
  images: string[];
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface Cart {
  id: string;
  userId: string;
  items: CartItem[];
  total: number;
}

export interface Order {
  id: string;
  clubId: string;
  userId: string;
  items: CartItem[];
  total: number;
  status: "pending" | "paid" | "shipped" | "delivered" | "cancelled";
  createdAt: string;
}

export async function listProducts(_clubId: string) {
  return { status: 501, message: "Coming Soon" };
}

export async function getProduct(_clubId: string, _productId: string) {
  return { status: 501, message: "Coming Soon" };
}

export async function createOrder(_clubId: string, _cart: Cart) {
  return { status: 501, message: "Coming Soon" };
}

export async function getOrderStatus(_clubId: string, _orderId: string) {
  return { status: 501, message: "Coming Soon" };
}
