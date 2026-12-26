export type PerfumeCategory = 'Woody' | 'Floral' | 'Fresh' | 'Oriental' | 'Oud' | 'Unisex';

export interface Product {
  id: number;
  name: string;
  category: PerfumeCategory;
  concentration: string;
  volumeMl: number;
  notes: string;
  shortDescription: string;
  description: string;
  price: string;
  stockQuantity: number;
  isAvailable: boolean;
  imageUrl: string;
  imagePosition: 'center' | 'right' | 'left' | 'top';
  createdAt: string;
  updatedAt: string;
}

export interface ShopSettings {
  id: number;
  shopName: string;
  tagline: string;
  whatsappNumber: string;
  telegramUsername: string;
  currencySymbol: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalProducts: number;
  availableProducts: number;
  outOfStockProducts: number;
  totalUnits: number;
  recentProducts: Product[];
}

export interface AuthProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'viewer';
  isAdmin: boolean;
}

export type ToastMessage = {
  id: number;
  type: 'success' | 'error';
  text: string;
};

export function formatPrice(price: string | number, currencySymbol = '$'): string {
  const num = typeof price === 'number' ? price : Number.parseFloat(price);
  if (!Number.isFinite(num)) return `${currencySymbol}0.00`;
  return `${currencySymbol}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function isProductOrderable(product: Product): boolean {
  return product.isAvailable && product.stockQuantity > 0;
}
