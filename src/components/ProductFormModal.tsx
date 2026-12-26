import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  PERFUME_CATEGORIES,
  isSafeImageUrl,
} from '../lib/validation.ts';
import type { PerfumeCategory, Product } from '../types.ts';
import { PerfumeImage } from './PerfumeImage.tsx';

interface ProductFormModalProps {
  open: boolean;
  initialProduct: Product | null;
  currencySymbol: string;
  onClose: () => void;
  onSaved: (product: Product, mode: 'created' | 'updated') => void;
  onError: (message: string) => void;
}

interface FormState {
  name: string;
  category: PerfumeCategory;
  concentration: string;
  volumeMl: string;
  notes: string;
  shortDescription: string;
  description: string;
  price: string;
  stockQuantity: string;
  isAvailable: boolean;
  imageUrl: string;
  imagePosition: 'center' | 'right' | 'left' | 'top';
}

const DEFAULT_FORM: FormState = {
  name: '',
  category: 'Woody',
  concentration: 'Eau de Parfum',
  volumeMl: '50',
  notes: '',
  shortDescription: '',
  description: '',
  price: '',
  stockQuantity: '10',
  isAvailable: true,
  imageUrl: '',
  imagePosition: 'center',
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (!base64) reject(new Error('Could not read selected file.'));
      else resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function ProductFormModal({
  open,
  initialProduct,
  currencySymbol,
  onClose,
  onSaved,
  onError,
}: ProductFormModalProps) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (initialProduct) {
      setForm({
        name: initialProduct.name,
        category: initialProduct.category,
        concentration: initialProduct.concentration || 'Eau de Parfum',
        volumeMl: String(initialProduct.volumeMl ?? 50),
        notes: initialProduct.notes || '',
        shortDescription: initialProduct.shortDescription,
        description: initialProduct.description,
        price: String(Number.parseFloat(initialProduct.price).toFixed(2)),
        stockQuantity: String(initialProduct.stockQuantity),
        isAvailable: initialProduct.isAvailable,
        imageUrl: initialProduct.imageUrl,
        imagePosition: initialProduct.imagePosition || 'center',
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setErrors({});
  }, [open, initialProduct]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploading) onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, saving, uploading, onClose]);

  if (!open) return null;

  const isEdit = Boolean(initialProduct);

  const handleImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      setErrors((prev) => ({ ...prev, imageUrl: 'Please select a JPG, PNG, or WebP image.' }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((prev) => ({ ...prev, imageUrl: 'Image must be smaller than 4 MB.' }));
      return;
    }

    setUploading(true);
    setErrors((prev) => ({ ...prev, imageUrl: undefined }));
    try {
      const dataBase64 = await fileToBase64(file);
      const res = await authFetch('/api/uploads', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64,
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Image upload failed.');
      }
      setForm((prev) => ({ ...prev, imageUrl: data.url! }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to upload image.';
      setErrors((prev) => ({ ...prev, imageUrl: message }));
      onError(message);
    } finally {
      setUploading(false);
    }
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.name.trim().length < 2) {
      next.name = 'Enter a perfume name (at least 2 characters).';
    }
    const priceNum = Number(form.price);
    if (!form.price.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      next.price = 'Enter a valid price greater than 0.';
    }
    const stockNum = Number(form.stockQuantity);
    if (
      form.stockQuantity.trim() === '' ||
      !Number.isInteger(stockNum) ||
      stockNum < 0
    ) {
      next.stockQuantity = 'Enter a whole stock quantity (0 or more).';
    }
    const volNum = Number(form.volumeMl);
    if (!Number.isInteger(volNum) || volNum < 5 || volNum > 1000) {
      next.volumeMl = 'Enter volume in ml (5–1000).';
    }
    if (form.shortDescription.trim().length < 6) {
      next.shortDescription = 'Add a short summary (at least 6 characters).';
    }
    if (form.description.trim().length < 10) {
      next.description = 'Add a full description (at least 10 characters).';
    }
    if (!form.imageUrl.trim() || !isSafeImageUrl(form.imageUrl)) {
      next.imageUrl = 'Upload an image or provide a valid HTTPS image URL.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (uploading || saving) return;
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        concentration: form.concentration.trim() || 'Eau de Parfum',
        volumeMl: Number(form.volumeMl),
        notes: form.notes.trim(),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        stockQuantity: Number(form.stockQuantity),
        isAvailable: form.isAvailable,
        imageUrl: form.imageUrl.trim(),
        imagePosition: form.imagePosition,
      };

      const url = isEdit ? `/api/products/${initialProduct!.id}` : '/api/products';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { product?: Product; error?: string };
      if (!res.ok || !data.product) {
        throw new Error(data.error || 'Could not save perfume.');
      }
      onSaved(data.product, isEdit ? 'updated' : 'created');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save perfume.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#9C9286] transition-colors focus:border-[#9E7B3F] focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/45 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
      onClick={() => {
        if (!saving && !uploading) onClose();
      }}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#FAF8F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-white px-6 py-4">
          <h2 id="product-form-title" className="font-serif text-2xl font-semibold text-[#141414]">
            {isEdit ? 'Edit Perfume' : 'Add New Perfume'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            aria-label="Close form"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#6B6258] transition-colors hover:bg-[#F2ECE3] hover:text-[#141414] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-6 space-y-6" noValidate>
          {/* Image Upload Section */}
          <div>
            <label className="block text-sm font-medium text-[#141414]">
              Product Image
            </label>
            <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="relative h-36 w-28 shrink-0 overflow-hidden rounded-2xl border border-[#E6DDD0] bg-[#F2ECE3]">
                {form.imageUrl ? (
                  <PerfumeImage
                    src={form.imageUrl}
                    alt={form.name || 'Perfume preview'}
                    position={form.imagePosition}
                    className="h-full w-full"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-[#8B8073]">
                    <ImagePlus className="h-6 w-6 stroke-[1.5]" aria-hidden="true" />
                    <span className="mt-1 text-[11px]">No image</span>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#141414] bg-white px-5 text-sm font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] disabled:opacity-60 whitespace-nowrap"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      Upload Image
                    </>
                  )}
                </button>
                <p className="text-xs text-[#6B6258]">
                  JPG, PNG, or WebP up to 4 MB. Saved locally in your shop storage.
                </p>

                <div>
                  <label htmlFor="image-url-input" className="text-xs font-medium text-[#6B6258]">
                    Or paste HTTPS image URL
                  </label>
                  <input
                    id="image-url-input"
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                    placeholder="/api/images/... or https://..."
                    className={`${inputClass} mt-1 text-xs`}
                  />
                </div>
                {errors.imageUrl && (
                  <p className="text-xs font-medium text-[#B42318]">{errors.imageUrl}</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="perfume-name" className="block text-sm font-medium text-[#141414]">
                Product Name
              </label>
              <input
                id="perfume-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Velvet Oud"
                className={inputClass}
              />
              {errors.name && <p className="mt-1 text-xs font-medium text-[#B42318]">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="perfume-category" className="block text-sm font-medium text-[#141414]">
                Category
              </label>
              <select
                id="perfume-category"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value as PerfumeCategory }))
                }
                className={inputClass}
              >
                {PERFUME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="perfume-concentration" className="block text-sm font-medium text-[#141414]">
                Concentration
              </label>
              <input
                id="perfume-concentration"
                type="text"
                value={form.concentration}
                onChange={(e) => setForm((prev) => ({ ...prev, concentration: e.target.value }))}
                placeholder="Eau de Parfum"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="perfume-price" className="block text-sm font-medium text-[#141414]">
                Price ({currencySymbol})
              </label>
              <input
                id="perfume-price"
                type="number"
                step="0.01"
                min="0.01"
                value={form.price}
                onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                placeholder="145.00"
                className={`${inputClass} tabular-nums`}
              />
              {errors.price && <p className="mt-1 text-xs font-medium text-[#B42318]">{errors.price}</p>}
            </div>

            <div>
              <label htmlFor="perfume-stock" className="block text-sm font-medium text-[#141414]">
                Stock Quantity
              </label>
              <input
                id="perfume-stock"
                type="number"
                step="1"
                min="0"
                value={form.stockQuantity}
                onChange={(e) => setForm((prev) => ({ ...prev, stockQuantity: e.target.value }))}
                className={`${inputClass} tabular-nums`}
              />
              {errors.stockQuantity && (
                <p className="mt-1 text-xs font-medium text-[#B42318]">{errors.stockQuantity}</p>
              )}
            </div>

            <div>
              <label htmlFor="perfume-volume" className="block text-sm font-medium text-[#141414]">
                Bottle Size (ml)
              </label>
              <input
                id="perfume-volume"
                type="number"
                step="1"
                min="5"
                max="1000"
                value={form.volumeMl}
                onChange={(e) => setForm((prev) => ({ ...prev, volumeMl: e.target.value }))}
                className={`${inputClass} tabular-nums`}
              />
              {errors.volumeMl && (
                <p className="mt-1 text-xs font-medium text-[#B42318]">{errors.volumeMl}</p>
              )}
            </div>

            <div>
              <label htmlFor="perfume-focus" className="block text-sm font-medium text-[#141414]">
                Image Focus
              </label>
              <select
                id="perfume-focus"
                value={form.imagePosition}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    imagePosition: e.target.value as 'center' | 'right' | 'left' | 'top',
                  }))
                }
                className={inputClass}
              >
                <option value="center">Center</option>
                <option value="right">Right</option>
                <option value="left">Left</option>
                <option value="top">Top</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="perfume-notes" className="block text-sm font-medium text-[#141414]">
                Fragrance Notes (comma-separated)
              </label>
              <input
                id="perfume-notes"
                type="text"
                value={form.notes}
                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Bergamot, iris, warm amber, sandalwood"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="perfume-short-desc" className="block text-sm font-medium text-[#141414]">
                Short Description
              </label>
              <input
                id="perfume-short-desc"
                type="text"
                maxLength={180}
                value={form.shortDescription}
                onChange={(e) => setForm((prev) => ({ ...prev, shortDescription: e.target.value }))}
                placeholder="One-line summary shown on the product card."
                className={inputClass}
              />
              {errors.shortDescription && (
                <p className="mt-1 text-xs font-medium text-[#B42318]">{errors.shortDescription}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="perfume-desc" className="block text-sm font-medium text-[#141414]">
                Full Description
              </label>
              <textarea
                id="perfume-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Describe the scent character, longevity, and mood."
                className={inputClass}
              />
              {errors.description && (
                <p className="mt-1 text-xs font-medium text-[#B42318]">{errors.description}</p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-3 rounded-xl border border-[#E6DDD0] bg-white px-4 py-3 text-sm text-[#141414]">
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={(e) => setForm((prev) => ({ ...prev, isAvailable: e.target.checked }))}
              className="h-4 w-4 accent-[#141414]"
            />
            <span>Available for customer orders</span>
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-[#E6DDD0] pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving || uploading}
              className="min-h-[42px] rounded-full border border-[#E6DDD0] bg-white px-5 text-sm font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] disabled:opacity-50 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#141414] px-6 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : isEdit ? (
                'Save Changes'
              ) : (
                'Add Perfume'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
