export interface UserRow {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'viewer';
  createdAt: string;
}

export interface ProductImageRow {
  id: number;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByUid: string;
  createdAt: string;
}

export interface ProductRow {
  id: number;
  name: string;
  category: string;
  concentration: string;
  volumeMl: number;
  notes: string;
  shortDescription: string;
  description: string;
  price: string;
  stockQuantity: number;
  isAvailable: boolean;
  imageUrl: string;
  imagePosition: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShopSettingsRow {
  id: number;
  shopName: string;
  tagline: string;
  whatsappNumber: string;
  telegramUsername: string;
  currencySymbol: string;
  updatedAt: string;
}
