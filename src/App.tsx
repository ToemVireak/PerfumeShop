import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Image as ImageIcon,
  Loader2,
  Menu,
  MessageCircle,
  Search,
  Send,
  X,
} from 'lucide-react';
import { PERFUME_CATEGORIES } from './lib/validation.ts';
import {
  formatPrice,
  isProductOrderable,
  type Product,
  type ShopSettings,
  type ToastMessage,
} from './types.ts';
import { PerfumeImage } from './components/PerfumeImage.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { Toast } from './components/Toast.tsx';

type ViewMode = 'shop' | 'admin';

const DEFAULT_SETTINGS: ShopSettings = {
  id: 1,
  shopName: 'Perfume Shop',
  tagline: 'Small-batch fine fragrances crafted in balanced black, amber, and botanical accords.',
  whatsappNumber: '15551234567',
  telegramUsername: 'perfumeshop_concierge',
  currencySymbol: '$',
  updatedAt: '',
};

const HERO_IMAGE = '/src/assets/images/hero_perfume_atelier_1798267404992.jpg';

export default function App() {
  const [view, setView] = useState<ViewMode>('shop');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), type, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  const fetchCatalog = useCallback(async () => {
    try {
      setLoadError(null);
      const [productsRes, settingsRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/settings'),
      ]);
      const productsJson = (await productsRes.json()) as { products?: Product[]; error?: string };
      if (!productsRes.ok) {
        throw new Error(productsJson.error || 'Could not load perfumes.');
      }
      setProducts(productsJson.products ?? []);

      if (settingsRes.ok) {
        const settingsJson = (await settingsRes.json()) as { settings?: ShopSettings };
        if (settingsJson.settings) {
          setSettings(settingsJson.settings);
        }
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to connect to the shop right now.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return products.filter((item) => {
      const matchCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.shortDescription.toLowerCase().includes(query) ||
        item.notes.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);
      return matchCategory && matchQuery;
    });
  }, [products, searchTerm, selectedCategory]);

  const generalWhatsAppUrl = `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent('Hello! I would like to inquire about your perfumes.')}`;
  const generalTelegramUrl = `https://t.me/${settings.telegramUsername.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '')}`;

  const jumpToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (view !== 'shop') {
      setView('shop');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#141414]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E6DDD0]/90 bg-[#FAF8F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setView('shop');
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-serif text-2xl font-semibold tracking-tight text-[#141414] whitespace-nowrap shrink-0"
          >
            {settings.shopName}
          </button>

          {/* Zone 2: 4 clean single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A5249]"
          >
            <button
              type="button"
              onClick={() => jumpToSection('collection')}
              className="hover:text-[#141414] transition-colors whitespace-nowrap shrink-0"
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() => jumpToSection('how-to-order')}
              className="hover:text-[#141414] transition-colors whitespace-nowrap shrink-0"
            >
              How to Order
            </button>
            <button
              type="button"
              onClick={() => jumpToSection('contact')}
              className="hover:text-[#141414] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => {
                setView('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                view === 'admin'
                  ? 'text-[#141414] underline decoration-[#9E7B3F] decoration-2 underline-offset-8'
                  : 'hover:text-[#141414]'
              }`}
            >
              Admin
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            {view === 'admin' ? (
              <button
                type="button"
                onClick={() => setView('shop')}
                className="hidden sm:inline-flex min-h-[40px] items-center rounded-full bg-[#141414] px-5 text-xs font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] whitespace-nowrap shrink-0"
              >
                View Shop
              </button>
            ) : (
              <a
                href={generalWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#141414] px-5 text-xs font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] whitespace-nowrap shrink-0"
              >
                Order Now
                <ArrowUpRight className="h-3.5 w-3.5 text-[#C5A059]" aria-hidden="true" />
              </a>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E6DDD0] bg-white text-[#141414] md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E6DDD0] bg-white px-5 py-4 md:hidden">
            <div className="flex flex-col gap-1 text-sm font-medium text-[#141414]">
              <button
                type="button"
                onClick={() => jumpToSection('collection')}
                className="min-h-[44px] rounded-xl px-3 text-left hover:bg-[#F2ECE3]"
              >
                Collection
              </button>
              <button
                type="button"
                onClick={() => jumpToSection('how-to-order')}
                className="min-h-[44px] rounded-xl px-3 text-left hover:bg-[#F2ECE3]"
              >
                How to Order
              </button>
              <button
                type="button"
                onClick={() => jumpToSection('contact')}
                className="min-h-[44px] rounded-xl px-3 text-left hover:bg-[#F2ECE3]"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => {
                  setView(view === 'admin' ? 'shop' : 'admin');
                  setMobileMenuOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="min-h-[44px] rounded-xl px-3 text-left text-[#9E7B3F] hover:bg-[#F2ECE3]"
              >
                {view === 'admin' ? 'View Customer Shop' : 'Admin Dashboard'}
              </button>
              <a
                href={generalWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#141414] text-sm font-medium text-[#FAF8F5]"
              >
                <MessageCircle className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
                Order on WhatsApp
              </a>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {view === 'admin' ? (
          <AdminDashboard
            products={products}
            settings={settings}
            onProductsChanged={fetchCatalog}
            onSettingsChanged={setSettings}
            onNotify={notify}
            onPreviewProduct={(product) => setSelectedProduct(product)}
          />
        ) : (
          <>
            {/* Section 1: Editorial Split Hero */}
            <section className="mx-auto max-w-6xl px-5 pb-12 pt-8 sm:px-8 sm:pb-16 sm:pt-12">
              <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="flex flex-col justify-center lg:col-span-5">
                  <p className="text-xs font-medium tracking-[0.14em] text-[#9E7B3F]">
                    Fine Fragrance Atelier
                  </p>
                  <h1 className="mt-4 font-serif text-[clamp(2.65rem,5vw,4.1rem)] font-medium leading-[1.06] tracking-tight text-[#141414]">
                    Quiet luxury, bottled to linger.
                  </h1>
                  <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#5A5249]">
                    {settings.tagline}
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => jumpToSection('collection')}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#141414] px-7 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] whitespace-nowrap"
                    >
                      Explore Collection
                      <ArrowRight className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToSection('how-to-order')}
                      className="text-sm font-medium text-[#141414] underline decoration-[#C5A059] underline-offset-8 transition-colors hover:text-[#9E7B3F] whitespace-nowrap"
                    >
                      Direct ordering
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#EFE9DF] lg:h-full lg:aspect-auto lg:min-h-[400px]">
                    <PerfumeImage
                      src={HERO_IMAGE}
                      alt="Aura Eau de Parfum resting on a warm travertine pedestal"
                      position="right"
                      className="h-full w-full"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Search, Category Filter & Perfume Catalog Grid */}
            <section
              id="collection"
              className="mx-auto max-w-6xl border-t border-[#E6DDD0] px-5 py-14 sm:px-8 sm:py-16"
            >
              <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#141414] sm:text-4xl">
                    The Collection
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6B6258] tabular-nums">
                    {loading
                      ? 'Loading fragrances...'
                      : `Found ${filteredProducts.length} ${filteredProducts.length === 1 ? 'fragrance' : 'fragrances'}`}
                  </p>
                </div>

                {/* Search & stock poster trigger */}
                <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center md:w-auto">
                  <button
                    type="button"
                    onClick={() => setPosterOpen(true)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E2D9CB] bg-white px-4 text-xs font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] whitespace-nowrap shrink-0"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[#9E7B3F]" aria-hidden="true" />
                    Stock List Poster
                  </button>
                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B8073]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search perfumes..."
                      aria-label="Search perfumes by name"
                      className="min-h-[44px] w-full rounded-full border border-[#E2D9CB] bg-white pl-11 pr-4 text-sm text-[#141414] placeholder:text-[#9C9286] shadow-[0_1px_2px_rgba(20,20,20,0.03)] transition-colors focus:border-[#9E7B3F] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Interactive Category Filter Buttons */}
              <div className="mt-7 flex items-center gap-2 overflow-x-auto pb-1">
                {(['All', ...PERFUME_CATEGORIES] as const).map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`min-h-[38px] rounded-full border px-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#141414] bg-[#141414] text-[#FAF8F5]'
                          : 'border-[#E6DDD0] bg-white text-[#5A5249] hover:border-[#C5B7A3] hover:text-[#141414]'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              {/* Error State */}
              {loadError && (
                <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E6B8B3] bg-[#FEF4F2] p-6 text-sm text-[#7A271A] sm:flex-row">
                  <span>{loadError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchCatalog()}
                    className="min-h-[38px] rounded-full bg-[#141414] px-5 text-xs font-medium text-white whitespace-nowrap"
                  >
                    Try Again
                  </button>
                </div>
              )}

              {/* Loading Skeleton */}
              {loading && (
                <div className="mt-10 flex items-center justify-center py-20 text-sm text-[#6B6258]">
                  <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-[#9E7B3F]" aria-hidden="true" />
                  Loading perfume catalog...
                </div>
              )}

              {/* Empty Search State */}
              {!loading && !loadError && filteredProducts.length === 0 && (
                <div className="mt-10 rounded-3xl border border-[#E6DDD0] bg-white px-6 py-16 text-center">
                  <h3 className="font-serif text-2xl font-semibold text-[#141414]">
                    No perfumes found
                  </h3>
                  <p className="mt-2 text-sm text-[#6B6258]">
                    Try clearing your search or choosing another fragrance category.
                  </p>
                  {(searchTerm || selectedCategory !== 'All') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setSelectedCategory('All');
                      }}
                      className="mt-5 min-h-[40px] rounded-full border border-[#141414] bg-white px-5 text-xs font-medium text-[#141414] hover:bg-[#F2ECE3]"
                    >
                      Show all perfumes
                    </button>
                  )}
                </div>
              )}

              {/* Uniform 3-Column Product Card Grid */}
              {!loading && !loadError && filteredProducts.length > 0 && (
                <div className="mt-9 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
                  {filteredProducts.map((product) => {
                    const orderable = isProductOrderable(product);
                    return (
                      <article
                        key={product.id}
                        onClick={() => setSelectedProduct(product)}
                        className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E8E1D6] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-14px_rgba(20,20,20,0.16)]"
                      >
                        <div className="aspect-[3/4] w-full overflow-hidden bg-[#F2ECE3]">
                          <PerfumeImage
                            src={product.imageUrl}
                            alt={product.name}
                            position={product.imagePosition}
                            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>

                        <div className="flex flex-1 flex-col p-5">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#6B6258]">
                            <span>
                              {product.category} ·{' '}
                              <span className="tabular-nums">{product.volumeMl} ml</span>
                            </span>
                            {!orderable && (
                              <span className="font-medium text-[#8C2D23]">Out of stock</span>
                            )}
                          </div>

                          <h3 className="mt-2 font-serif text-[23px] font-semibold leading-snug text-[#141414]">
                            {product.name}
                          </h3>

                          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#6B6258]">
                            {product.shortDescription}
                          </p>

                          <div className="mt-auto flex items-center justify-between pt-5">
                            <span className="text-[17px] font-semibold tabular-nums text-[#141414]">
                              {formatPrice(product.price, settings.currencySymbol)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedProduct(product);
                              }}
                              aria-label={`View details for ${product.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141414] text-[#FAF8F5] transition-colors group-hover:bg-[#9E7B3F]"
                            >
                              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Clean How to Order & Direct Contact */}
            <section
              id="how-to-order"
              className="border-t border-[#E6DDD0] bg-[#F2ECE3]/75"
            >
              <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
                <div className="max-w-xl">
                  <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#141414] sm:text-4xl">
                    Simple, personal ordering.
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5A5249]">
                    No accounts or complicated checkouts. Browse freely and message us directly to reserve your bottle.
                  </p>
                </div>

                <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
                  <div className="border-t border-[#D6CBB9] pt-5">
                    <p className="font-serif text-xl font-semibold text-[#9E7B3F] tabular-nums">01</p>
                    <h3 className="mt-2 text-base font-semibold text-[#141414]">
                      Select your fragrance
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5A5249]">
                      Tap any perfume card to explore its scent notes, bottle size, and current availability.
                    </p>
                  </div>
                  <div className="border-t border-[#D6CBB9] pt-5">
                    <p className="font-serif text-xl font-semibold text-[#9E7B3F] tabular-nums">02</p>
                    <h3 className="mt-2 text-base font-semibold text-[#141414]">
                      Message to order
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5A5249]">
                      Open WhatsApp or Telegram with your chosen perfume and quantity already filled in.
                    </p>
                  </div>
                  <div className="border-t border-[#D6CBB9] pt-5">
                    <p className="font-serif text-xl font-semibold text-[#9E7B3F] tabular-nums">03</p>
                    <h3 className="mt-2 text-base font-semibold text-[#141414]">
                      Confirm delivery
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5A5249]">
                      We reply personally to arrange pickup or delivery at a time that suits you.
                    </p>
                  </div>
                </div>

                <div
                  id="contact"
                  className="mt-12 flex flex-wrap items-center gap-3"
                >
                  <a
                    href="https://www.facebook.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#141414] px-6 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
                    Chat on Facebook
                  </a>
                  <a
                    href={generalTelegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#141414] bg-white px-6 text-sm font-medium text-[#141414] transition-colors hover:bg-[#FAF8F5] whitespace-nowrap"
                  >
                    <Send className="h-4 w-4 text-[#9E7B3F]" aria-hidden="true" />
                    Chat on Telegram
                  </a>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E6DDD0] bg-[#FAF8F5]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-8 text-xs text-[#6B6258] sm:flex-row sm:items-center sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-serif text-lg font-semibold text-[#141414]">
              {settings.shopName}
            </span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} All rights reserved.</span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href={generalWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#141414] transition-colors whitespace-nowrap"
            >
              WhatsApp
            </a>
            <a
              href={generalTelegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#141414] transition-colors whitespace-nowrap"
            >
              Telegram
            </a>
            <button
              type="button"
              onClick={() => {
                setView('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#141414] transition-colors whitespace-nowrap"
            >
              Owner Admin
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        settings={settings}
        onClose={() => setSelectedProduct(null)}
      />

      {posterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/65 p-4 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label="Perfume in stock poster"
          onClick={() => setPosterOpen(false)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-xl overflow-auto rounded-3xl border border-[#E6DDD0] bg-[#FAF8F5] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPosterOpen(false)}
              aria-label="Close stock poster"
              className="sticky top-2 ml-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DDD0] bg-white text-[#141414] shadow-sm transition-colors hover:bg-[#141414] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <img
              src="/assets/aistudio/image_704ee844.png"
              alt="Perfume In Stock — Women Scents catalog poster"
              referrerPolicy="no-referrer"
              className="h-auto w-full rounded-2xl"
            />
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
