import fs from 'node:fs/promises';
import { mutateStore, readStore, resolveSafeImagePath } from './index.ts';
import type { ProductRow, ShopSettingsRow, UserRow } from './schema.ts';

export function isAdminEmailEnv(email: string): boolean {
  const configured = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
  if (!configured || !email) return false;
  return email.trim().toLowerCase() === configured;
}

export async function getAdminCount(): Promise<number> {
  const store = await readStore();
  return store.users.filter((u) => u.role === 'admin').length;
}

export async function syncAndFetchUser(
  uid: string,
  email: string,
  displayName: string,
): Promise<UserRow> {
  return mutateStore((store) => {
    const shouldPromoteByEnv = isAdminEmailEnv(email);
    const existing = store.users.find((u) => u.uid === uid);

    if (existing) {
      existing.email = email;
      if (displayName) existing.displayName = displayName;
      if (shouldPromoteByEnv) existing.role = 'admin';
      return { ...existing };
    }

    const created: UserRow = {
      id: store.counters.userId++,
      uid,
      email,
      displayName,
      role: shouldPromoteByEnv ? 'admin' : 'viewer',
      createdAt: new Date().toISOString(),
    };
    store.users.push(created);
    return { ...created };
  });
}

export async function claimInitialAdmin(uid: string): Promise<{ claimed: boolean; user: UserRow }> {
  return mutateStore((store) => {
    const current = store.users.find((u) => u.uid === uid);
    if (!current) {
      throw new Error('User record not found.');
    }

    const configured = process.env['ADMIN_EMAIL']?.trim();
    if (configured) {
      return { claimed: current.role === 'admin', user: { ...current } };
    }

    const totalAdmins = store.users.filter((u) => u.role === 'admin').length;
    if (totalAdmins > 0) {
      return { claimed: current.role === 'admin', user: { ...current } };
    }

    current.role = 'admin';
    return { claimed: true, user: { ...current } };
  });
}

export async function listPublicProducts(search?: string, category?: string): Promise<ProductRow[]> {
  const store = await readStore();
  const normalizedCategory = category && category !== 'All' ? category : null;
  const query = search?.trim().toLowerCase() ?? '';

  const filtered = store.products.filter((item) => {
    if (normalizedCategory && item.category !== normalizedCategory) return false;
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      item.notes.toLowerCase().includes(query) ||
      item.shortDescription.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query)
    );
  });

  filtered.sort((a, b) => {
    const aStudio = a.imageUrl.startsWith('/src/assets/images/') ? 0 : 1;
    const bStudio = b.imageUrl.startsWith('/src/assets/images/') ? 0 : 1;
    if (aStudio !== bStudio) return aStudio - bStudio;
    return a.id - b.id;
  });

  return filtered.map((item) => ({ ...item }));
}

export async function getProductById(id: number): Promise<ProductRow | null> {
  const store = await readStore();
  const found = store.products.find((item) => item.id === id);
  return found ? { ...found } : null;
}

export async function createProduct(input: {
  name: string;
  category: string;
  concentration: string;
  volumeMl: number;
  notes: string;
  shortDescription: string;
  description: string;
  price: number;
  stockQuantity: number;
  isAvailable: boolean;
  imageUrl: string;
  imagePosition: string;
}): Promise<ProductRow> {
  return mutateStore((store) => {
    const nowIso = new Date().toISOString();
    const created: ProductRow = {
      id: store.counters.productId++,
      name: input.name,
      category: input.category,
      concentration: input.concentration,
      volumeMl: input.volumeMl,
      notes: input.notes,
      shortDescription: input.shortDescription,
      description: input.description,
      price: input.price.toFixed(2),
      stockQuantity: input.stockQuantity,
      isAvailable: input.isAvailable,
      imageUrl: input.imageUrl,
      imagePosition: input.imagePosition,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.products.push(created);
    return { ...created };
  });
}

export async function updateProduct(
  id: number,
  input: {
    name: string;
    category: string;
    concentration: string;
    volumeMl: number;
    notes: string;
    shortDescription: string;
    description: string;
    price: number;
    stockQuantity: number;
    isAvailable: boolean;
    imageUrl: string;
    imagePosition: string;
  },
): Promise<ProductRow | null> {
  return mutateStore((store) => {
    const target = store.products.find((item) => item.id === id);
    if (!target) return null;

    target.name = input.name;
    target.category = input.category;
    target.concentration = input.concentration;
    target.volumeMl = input.volumeMl;
    target.notes = input.notes;
    target.shortDescription = input.shortDescription;
    target.description = input.description;
    target.price = input.price.toFixed(2);
    target.stockQuantity = input.stockQuantity;
    target.isAvailable = input.isAvailable;
    target.imageUrl = input.imageUrl;
    target.imagePosition = input.imagePosition;
    target.updatedAt = new Date().toISOString();
    return { ...target };
  });
}

export async function updateProductAvailability(
  id: number,
  isAvailable: boolean,
): Promise<ProductRow | null> {
  return mutateStore((store) => {
    const target = store.products.find((item) => item.id === id);
    if (!target) return null;
    target.isAvailable = isAvailable;
    target.updatedAt = new Date().toISOString();
    return { ...target };
  });
}

export async function deleteProduct(id: number): Promise<boolean> {
  return mutateStore((store) => {
    const index = store.products.findIndex((item) => item.id === id);
    if (index === -1) return false;
    store.products.splice(index, 1);
    return true;
  });
}

export async function getDashboardStats() {
  const store = await readStore();
  const totalProducts = store.products.length;
  const availableProducts = store.products.filter(
    (p) => p.isAvailable && p.stockQuantity > 0,
  ).length;
  const outOfStockProducts = store.products.filter(
    (p) => p.stockQuantity === 0 || !p.isAvailable,
  ).length;
  const totalUnits = store.products.reduce((sum, p) => sum + p.stockQuantity, 0);

  const recentProducts = [...store.products]
    .sort((a, b) => {
      const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      if (timeDiff !== 0) return timeDiff;
      return b.id - a.id;
    })
    .slice(0, 5)
    .map((p) => ({ ...p }));

  return {
    totalProducts,
    availableProducts,
    outOfStockProducts,
    totalUnits,
    recentProducts,
  };
}

export async function saveProductImage(input: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  uploadedByUid: string;
}) {
  return mutateStore(async (store) => {
    const id = store.counters.imageId++;
    const filePath = resolveSafeImagePath(id);
    const buffer = Buffer.from(input.dataBase64, 'base64');
    await fs.writeFile(filePath, buffer);

    store.images.push({
      id,
      filename: input.filename,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      uploadedByUid: input.uploadedByUid,
      createdAt: new Date().toISOString(),
    });

    return { id, mimeType: input.mimeType, sizeBytes: input.sizeBytes };
  });
}

export async function getProductImageById(id: number) {
  const store = await readStore();
  const meta = store.images.find((img) => img.id === id);
  if (!meta) return null;

  try {
    const filePath = resolveSafeImagePath(id);
    const bytes = await fs.readFile(filePath);
    return {
      id: meta.id,
      mimeType: meta.mimeType,
      dataBase64: bytes.toString('base64'),
    };
  } catch {
    return null;
  }
}

export async function getShopSettings(): Promise<ShopSettingsRow> {
  const store = await readStore();
  return { ...store.settings };
}

export async function updateShopSettings(input: {
  shopName: string;
  tagline: string;
  whatsappNumber: string;
  telegramUsername: string;
  currencySymbol: string;
}): Promise<ShopSettingsRow> {
  return mutateStore((store) => {
    store.settings = {
      id: 1,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    return { ...store.settings };
  });
}
