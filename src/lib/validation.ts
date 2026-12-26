import { z } from 'zod';

export const PERFUME_CATEGORIES = [
  'Woody',
  'Floral',
  'Fresh',
  'Oriental',
  'Oud',
  'Unisex',
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/images/') && /^\/api\/images\/\d+$/.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return true;
  }
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const productInputSchema = z.object({
  name: z.string().trim().min(2, 'Product name must be at least 2 characters.').max(120, 'Product name is too long.'),
  category: z.enum(PERFUME_CATEGORIES, { message: 'Please select a valid category.' }),
  concentration: z.string().trim().min(2).max(60).optional().default('Eau de Parfum'),
  volumeMl: z.coerce.number().int().min(5, 'Volume must be at least 5 ml.').max(1000, 'Volume seems too large.').optional().default(50),
  notes: z.string().trim().max(240, 'Notes text is too long.').optional().default(''),
  shortDescription: z.string().trim().min(6, 'Short description must be at least 6 characters.').max(180, 'Keep short description under 180 characters.'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000, 'Description is too long.'),
  price: z.coerce.number().finite().positive('Price must be greater than zero.').max(50000, 'Price exceeds maximum allowed.'),
  stockQuantity: z.coerce.number().int('Stock must be a whole number.').min(0, 'Stock cannot be negative.').max(100000, 'Stock exceeds maximum allowed.'),
  isAvailable: z.boolean().optional().default(true),
  imageUrl: z.string().trim().min(1, 'Please upload a product image or provide a valid URL.').refine(isSafeImageUrl, {
    message: 'Image URL must be an uploaded image or a secure HTTPS URL.',
  }),
  imagePosition: z.enum(['center', 'right', 'left', 'top']).optional().default('center'),
});

export const productAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
});

export const settingsInputSchema = z.object({
  shopName: z.string().trim().min(2, 'Shop name is required.').max(80),
  tagline: z.string().trim().min(4, 'Tagline is required.').max(240),
  whatsappNumber: z
    .string()
    .trim()
    .transform((val) => val.replace(/[^\d]/g, ''))
    .refine((val) => val.length >= 6 && val.length <= 16, {
      message: 'Enter a valid WhatsApp phone number with country code (digits only, 6–16 characters).',
    }),
  telegramUsername: z
    .string()
    .trim()
    .transform((val) => val.replace(/^@+/, '').replace(/^https?:\/\/t\.me\//i, ''))
    .refine((val) => /^[a-zA-Z0-9_]{3,32}$/.test(val), {
      message: 'Enter a valid Telegram username (3–32 letters, numbers, or underscores).',
    }),
  currencySymbol: z.string().trim().min(1).max(4).default('$'),
});

export const imageUploadSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
  dataBase64: z.string().min(16, 'Image payload is empty.'),
});

export function buildWhatsAppOrderUrl(
  phoneDigits: string,
  productName: string,
  priceLabel: string,
  quantity: number
): string {
  const cleanPhone = phoneDigits.replace(/[^\d]/g, '');
  const message = `Hello! I would like to order ${quantity} × ${productName} (${priceLabel} each). Is it currently available?`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function buildTelegramOrderUrl(
  username: string,
  productName: string,
  priceLabel: string,
  quantity: number
): string {
  const cleanUser = username.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '');
  const message = `Hello! I would like to order ${quantity} × ${productName} (${priceLabel} each).`;
  return `https://t.me/${cleanUser}?text=${encodeURIComponent(message)}`;
}
