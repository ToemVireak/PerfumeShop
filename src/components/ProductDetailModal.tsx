import { useEffect, useState } from 'react';
import { MessageCircle, Minus, Plus, Send, X } from 'lucide-react';
import {
  formatPrice,
  isProductOrderable,
  type Product,
  type ShopSettings,
} from '../types.ts';
import {
  buildTelegramOrderUrl,
  buildWhatsAppOrderUrl,
} from '../lib/validation.ts';
import { PerfumeImage } from './PerfumeImage.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  settings: ShopSettings;
  onClose: () => void;
}

export function ProductDetailModal({
  product,
  settings,
  onClose,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [product, onClose]);

  if (!product) return null;

  const orderable = isProductOrderable(product);
  const priceLabel = formatPrice(product.price, settings.currencySymbol);
  const maxQty = Math.max(1, product.stockQuantity || 1);

  const whatsappUrl = buildWhatsAppOrderUrl(
    settings.whatsappNumber,
    product.name,
    priceLabel,
    quantity,
  );
  const telegramUrl = buildTelegramOrderUrl(
    settings.telegramUsername,
    product.name,
    priceLabel,
    quantity,
  );

  const notesList = product.notes
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#141414]/50 p-0 sm:items-center sm:p-6 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-y-auto rounded-t-3xl border border-[#E6DDD0] bg-[#FAF8F5] shadow-2xl sm:grid sm:grid-cols-12 sm:overflow-hidden sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#E6DDD0] bg-white/95 text-[#141414] transition-colors hover:bg-[#141414] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Left Image Stage */}
        <div className="relative bg-[#F2ECE3] sm:col-span-6">
          <div className="aspect-[4/5] w-full sm:h-full sm:aspect-auto">
            <PerfumeImage
              src={product.imageUrl}
              alt={product.name}
              position={product.imagePosition}
              className="h-full w-full"
            />
          </div>
        </div>

        {/* Right Contiguous Detail Module */}
        <div className="flex flex-col justify-between p-6 sm:col-span-6 sm:max-h-[90vh] sm:overflow-y-auto sm:p-8 lg:p-10">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6258] pr-10">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>{product.concentration}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.volumeMl} ml</span>
            </div>

            <h2
              id="pdp-title"
              className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#141414] sm:text-4xl"
            >
              {product.name}
            </h2>

            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3 border-b border-[#E6DDD0] pb-5">
              <span className="text-2xl font-semibold tracking-tight text-[#141414] tabular-nums">
                {priceLabel}
              </span>
              <span
                className={`text-xs font-medium tabular-nums ${
                  orderable ? 'text-[#5C4A26]' : 'text-[#8C2D23]'
                }`}
              >
                {orderable
                  ? `Available · ${product.stockQuantity} in stock`
                  : product.stockQuantity === 0
                    ? 'Out of stock'
                    : 'Currently unavailable'}
              </span>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#463F37]">
              {product.description}
            </p>

            {notesList.length > 0 && (
              <div className="mt-6 border-t border-[#E6DDD0] pt-5">
                <p className="text-xs font-medium text-[#6B6258]">Fragrance Notes</p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#141414]">
                  {notesList.join(' · ')}
                </p>
              </div>
            )}
          </div>

          <div className="mt-8 space-y-4 border-t border-[#E6DDD0] pt-6">
            {orderable && (
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-[#463F37]">Quantity</span>
                <div className="inline-flex items-center gap-1 rounded-full border border-[#DDD2C2] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#141414] transition-colors hover:bg-[#F2ECE3] disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="min-w-[2.25rem] text-center text-sm font-semibold tabular-nums text-[#141414]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    disabled={quantity >= maxQty}
                    aria-label="Increase quantity"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#141414] transition-colors hover:bg-[#F2ECE3] disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#141414] px-6 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
                {orderable ? 'Order on WhatsApp' : 'Ask on WhatsApp'}
              </a>
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#141414] bg-white px-6 text-sm font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] whitespace-nowrap"
              >
                <Send className="h-4 w-4 text-[#9E7B3F]" aria-hidden="true" />
                {orderable ? 'Order on Telegram' : 'Ask on Telegram'}
              </a>
            </div>

            <p className="text-center text-xs text-[#6B6258]">
              Direct personal ordering — no account or checkout required.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
