import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import {
  formatPrice,
  isProductOrderable,
  type AuthProfile,
  type DashboardStats,
  type Product,
  type ShopSettings,
} from '../types.ts';
import { PerfumeImage } from './PerfumeImage.tsx';
import { ProductFormModal } from './ProductFormModal.tsx';
import { ConfirmModal } from './ConfirmModal.tsx';

type AdminTab = 'overview' | 'products' | 'settings';

interface AdminDashboardProps {
  products: Product[];
  settings: ShopSettings;
  onProductsChanged: () => Promise<void>;
  onSettingsChanged: (settings: ShopSettings) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onPreviewProduct: (product: Product) => void;
}

export function AdminDashboard({
  products,
  settings,
  onProductsChanged,
  onSettingsChanged,
  onNotify,
  onPreviewProduct,
}: AdminDashboardProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [canClaimAdmin, setCanClaimAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'out'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [settingsForm, setSettingsForm] = useState({
    shopName: settings.shopName,
    tagline: settings.tagline,
    whatsappNumber: settings.whatsappNumber,
    telegramUsername: settings.telegramUsername,
    currencySymbol: settings.currencySymbol,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsForm({
      shopName: settings.shopName,
      tagline: settings.tagline,
      whatsappNumber: settings.whatsappNumber,
      telegramUsername: settings.telegramUsername,
      currencySymbol: settings.currencySymbol,
    });
  }, [settings]);

  const loadAuthProfile = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await authFetch('/api/auth/me');
      const data = (await res.json()) as {
        user?: AuthProfile;
        canClaimAdmin?: boolean;
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Could not verify your account.');
      }
      setProfile(data.user);
      setCanClaimAdmin(Boolean(data.canClaimAdmin));
    } catch (err) {
      setProfile(null);
      setCanClaimAdmin(false);
      setAuthError(err instanceof Error ? err.message : 'Authentication check failed.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const res = await authFetch('/api/admin/stats');
      const data = (await res.json()) as DashboardStats & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load dashboard summary.');
      }
      setStats(data);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load summary.');
    } finally {
      setStatsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void loadAuthProfile();
      } else {
        setProfile(null);
        setCanClaimAdmin(false);
        setStats(null);
        setAuthError(null);
      }
    });
    return () => unsub();
  }, [loadAuthProfile]);

  useEffect(() => {
    if (profile?.isAdmin) {
      void loadStats();
    }
  }, [profile?.isAdmin, loadStats]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      setAuthError(message);
      setAuthLoading(false);
    }
  };

  const handleClaimAdmin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await authFetch('/api/auth/claim-admin', { method: 'POST' });
      const data = (await res.json()) as { user?: AuthProfile; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Could not claim owner access.');
      }
      setProfile(data.user);
      setCanClaimAdmin(false);
      onNotify('success', 'Owner dashboard access enabled for your account.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to claim owner access.';
      setAuthError(msg);
      onNotify('error', msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    onNotify('success', 'Signed out of admin dashboard.');
  };

  const handleToggleAvailability = async (product: Product) => {
    setTogglingId(product.id);
    try {
      const next = !product.isAvailable;
      const res = await authFetch(`/api/products/${product.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: next }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update availability.');
      await Promise.all([onProductsChanged(), loadStats()]);
      onNotify(
        'success',
        next ? `${product.name} marked as available.` : `${product.name} marked as unavailable.`,
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update availability.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleteBusy(true);
    try {
      const res = await authFetch(`/api/products/${deletingProduct.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not delete perfume.');
      const deletedName = deletingProduct.name;
      setDeletingProduct(null);
      await Promise.all([onProductsChanged(), loadStats()]);
      onNotify('success', `${deletedName} removed from your catalog.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not delete perfume.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await authFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      const data = (await res.json()) as { settings?: ShopSettings; error?: string };
      if (!res.ok || !data.settings) {
        throw new Error(data.error || 'Could not save shop settings.');
      }
      onSettingsChanged(data.settings);
      onNotify('success', 'Shop contact settings updated.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q);
      const orderable = isProductOrderable(item);
      if (statusFilter === 'available') return matchesQuery && orderable;
      if (statusFilter === 'out') return matchesQuery && !orderable;
      return matchesQuery;
    });
  }, [products, searchQuery, statusFilter]);

  // Loading auth state
  if (!authReady || (firebaseUser && authLoading && !profile)) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-20 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#9E7B3F]" aria-hidden="true" />
        <p className="mt-3 text-sm text-[#6B6258]">Checking admin access...</p>
      </section>
    );
  }

  // Signed-out owner login gate
  if (!firebaseUser || !profile) {
    return (
      <section className="mx-auto flex min-h-[68vh] max-w-md flex-col justify-center px-6 py-16">
        <div className="rounded-3xl border border-[#E6DDD0] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F2ECE3] text-[#141414]">
            <Lock className="h-5 w-5 text-[#9E7B3F]" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-serif text-3xl font-semibold text-[#141414]">
            Owner Admin Login
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#6B6258]">
            Sign in with your Google account to add, edit, upload images, and manage perfume availability.
          </p>

          {authError && (
            <div className="mt-5 rounded-xl border border-[#E6B8B3] bg-[#FEF4F2] px-4 py-3 text-left text-xs text-[#7A271A]">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={authLoading}
            className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#141414] px-6 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] disabled:opacity-60"
          >
            {authLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              'Sign in with Google'
            )}
          </button>
          <p className="mt-4 text-xs text-[#6B6258]">
            Customers do not need to sign in to browse perfumes.
          </p>
        </div>
      </section>
    );
  }

  // Signed in, non-admin state
  if (!profile.isAdmin) {
    return (
      <section className="mx-auto flex min-h-[68vh] max-w-lg flex-col justify-center px-6 py-16">
        <div className="rounded-3xl border border-[#E6DDD0] bg-white p-8 text-center shadow-sm">
          <h1 className="font-serif text-3xl font-semibold text-[#141414]">
            {canClaimAdmin ? 'Claim Owner Access' : 'Owner Access Required'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#6B6258]">
            {canClaimAdmin
              ? `No owner account has been assigned yet. Confirm below to set ${profile.email} as the administrator for Perfume Shop.`
              : `You are signed in as ${profile.email}. Only the shop owner account can add, edit, or delete perfumes.`}
          </p>

          {authError && (
            <div className="mt-5 rounded-xl border border-[#E6B8B3] bg-[#FEF4F2] px-4 py-3 text-left text-xs text-[#7A271A]">
              {authError}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {canClaimAdmin && (
              <button
                type="button"
                onClick={handleClaimAdmin}
                disabled={authLoading}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#141414] px-6 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] disabled:opacity-60 whitespace-nowrap"
              >
                {authLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Activating...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
                    Confirm as Owner
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E6DDD0] bg-white px-6 text-sm font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Authenticated Admin Workspace
  const totalProducts = stats?.totalProducts ?? products.length;
  const availableProducts =
    stats?.availableProducts ?? products.filter(isProductOrderable).length;
  const outOfStockProducts =
    stats?.outOfStockProducts ?? products.filter((p) => !isProductOrderable(p)).length;
  const totalUnits =
    stats?.totalUnits ?? products.reduce((sum, p) => sum + p.stockQuantity, 0);
  const recentProducts = stats?.recentProducts ?? products.slice(0, 5);

  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
      {/* Workspace Header */}
      <div className="flex flex-col gap-5 border-b border-[#E6DDD0] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs text-[#6B6258]">{profile.email}</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight text-[#141414]">
            Shop Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#141414] px-5 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
            Add Perfume
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#E6DDD0] bg-white px-4 text-sm font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>

      {/* Interactive Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-xl bg-[#F2ECE3] p-1 w-fit">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'products', label: 'Manage Products' },
            { id: 'settings', label: 'Order Settings' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[38px] rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-white text-[#141414] shadow-sm'
                : 'text-[#6B6258] hover:text-[#141414]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="mt-8 space-y-10">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
            <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5 sm:p-6">
              <p className="text-xs font-medium text-[#6B6258]">Total Products</p>
              <p className="mt-2 font-serif text-4xl font-semibold tabular-nums text-[#141414]">
                {statsLoading && !stats ? '—' : totalProducts}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5 sm:p-6">
              <p className="text-xs font-medium text-[#6B6258]">Available</p>
              <p className="mt-2 font-serif text-4xl font-semibold tabular-nums text-[#5C4A26]">
                {statsLoading && !stats ? '—' : availableProducts}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5 sm:p-6">
              <p className="text-xs font-medium text-[#6B6258]">Out of Stock</p>
              <p className="mt-2 font-serif text-4xl font-semibold tabular-nums text-[#8C2D23]">
                {statsLoading && !stats ? '—' : outOfStockProducts}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5 sm:p-6">
              <p className="text-xs font-medium text-[#6B6258]">Total Units</p>
              <p className="mt-2 font-serif text-4xl font-semibold tabular-nums text-[#141414]">
                {statsLoading && !stats ? '—' : totalUnits}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6DDD0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E6DDD0] px-6 py-4">
              <h2 className="font-serif text-2xl font-semibold text-[#141414]">
                Recently Added
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('products')}
                className="text-sm font-medium text-[#9E7B3F] underline-offset-4 hover:underline whitespace-nowrap"
              >
                View all products
              </button>
            </div>

            {recentProducts.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[#6B6258]">
                No perfumes added yet. Click &ldquo;Add Perfume&rdquo; to publish your first product.
              </div>
            ) : (
              <ul className="divide-y divide-[#EFE8DD]">
                {recentProducts.map((item) => {
                  const orderable = isProductOrderable(item);
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-[#FAF8F5]"
                    >
                      <button
                        type="button"
                        onClick={() => onPreviewProduct(item)}
                        className="h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F2ECE3]"
                        aria-label={`Preview ${item.name}`}
                      >
                        <PerfumeImage
                          src={item.imageUrl}
                          alt={item.name}
                          position={item.imagePosition}
                          className="h-full w-full"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-lg font-semibold text-[#141414]">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-[#6B6258]">
                          {item.category} · {item.volumeMl} ml ·{' '}
                          <span className="tabular-nums">{item.stockQuantity} in stock</span> ·{' '}
                          <span className={orderable ? 'text-[#5C4A26]' : 'text-[#8C2D23]'}>
                            {orderable ? 'Available' : 'Unavailable'}
                          </span>
                        </p>
                      </div>
                      <span className="hidden text-sm font-semibold tabular-nums text-[#141414] sm:inline">
                        {formatPrice(item.price, settings.currencySymbol)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(item);
                          setFormOpen(true);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white px-3.5 text-xs font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] whitespace-nowrap shrink-0"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Manage Products Tab */}
      {activeTab === 'products' && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B8073]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className="min-h-[42px] w-full rounded-full border border-[#DDD2C2] bg-white pl-10 pr-4 text-sm text-[#141414] placeholder:text-[#9C9286] focus:border-[#9E7B3F] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-white p-1 w-fit">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'available', label: 'Available' },
                  { id: 'out', label: 'Out / Hidden' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`min-h-[34px] rounded-full px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === f.id
                      ? 'bg-[#141414] text-[#FAF8F5]'
                      : 'text-[#6B6258] hover:text-[#141414]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white">
            {filteredProducts.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#6B6258]">
                No perfumes match your search. Try another keyword or add a new perfume.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead className="border-b border-[#E6DDD0] bg-[#FAF8F5] text-xs font-medium text-[#6B6258]">
                    <tr>
                      <th className="px-5 py-3.5">Perfume</th>
                      <th className="px-4 py-3.5">Price</th>
                      <th className="px-4 py-3.5">Stock</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DD]">
                    {filteredProducts.map((item) => {
                      const orderable = isProductOrderable(item);
                      return (
                        <tr key={item.id} className="transition-colors hover:bg-[#FAF8F5]/70">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3.5">
                              <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-[#F2ECE3]">
                                <PerfumeImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  position={item.imagePosition}
                                  className="h-full w-full"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-serif text-lg font-semibold text-[#141414]">
                                  {item.name}
                                </p>
                                <p className="truncate text-xs text-[#6B6258]">
                                  {item.category} · {item.volumeMl} ml
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-medium tabular-nums text-[#141414]">
                            {formatPrice(item.price, settings.currencySymbol)}
                          </td>
                          <td className="px-4 py-3.5 tabular-nums text-[#463F37]">
                            {item.stockQuantity}
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => void handleToggleAvailability(item)}
                              disabled={togglingId === item.id}
                              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap ${
                                orderable
                                  ? 'border-[#D7C9B4] bg-[#F7F2E9] text-[#5C4A26] hover:bg-[#EFE7D9]'
                                  : 'border-[#E6C5C1] bg-[#FEF4F2] text-[#8C2D23] hover:bg-[#FDE9E6]'
                              }`}
                            >
                              {item.isAvailable ? (
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {item.isAvailable
                                ? item.stockQuantity > 0
                                  ? 'Available'
                                  : 'Out of stock'
                                : 'Unavailable'}
                            </button>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(item);
                                  setFormOpen(true);
                                }}
                                aria-label={`Edit ${item.name}`}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white px-3 text-xs font-medium text-[#141414] transition-colors hover:bg-[#F2ECE3] whitespace-nowrap"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingProduct(item)}
                                aria-label={`Delete ${item.name}`}
                                className="inline-flex h-9 items-center justify-center rounded-full border border-[#E6DDD0] bg-white px-3 text-xs font-medium text-[#8C2D23] transition-colors hover:border-[#E6B8B3] hover:bg-[#FEF4F2] whitespace-nowrap"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Order Contact Settings Tab */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-8 max-w-xl rounded-2xl border border-[#E6DDD0] bg-white p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#141414]">
              Store & Order Contact Settings
            </h2>
            <p className="mt-1 text-sm text-[#6B6258]">
              Customers use these details when clicking Order on WhatsApp or Telegram.
            </p>
          </div>

          <div>
            <label htmlFor="setting-shop-name" className="block text-sm font-medium text-[#141414]">
              Shop Name
            </label>
            <input
              id="setting-shop-name"
              type="text"
              required
              value={settingsForm.shopName}
              onChange={(e) => setSettingsForm((s) => ({ ...s, shopName: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2.5 text-sm text-[#141414] focus:border-[#9E7B3F] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="setting-tagline" className="block text-sm font-medium text-[#141414]">
              Short Shop Description
            </label>
            <textarea
              id="setting-tagline"
              rows={2}
              required
              value={settingsForm.tagline}
              onChange={(e) => setSettingsForm((s) => ({ ...s, tagline: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2.5 text-sm text-[#141414] focus:border-[#9E7B3F] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="setting-whatsapp" className="block text-sm font-medium text-[#141414]">
                WhatsApp Number
              </label>
              <input
                id="setting-whatsapp"
                type="text"
                required
                value={settingsForm.whatsappNumber}
                onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappNumber: e.target.value }))}
                placeholder="15551234567"
                className="mt-1.5 w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2.5 text-sm tabular-nums text-[#141414] focus:border-[#9E7B3F] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#6B6258]">Include country code, digits only.</p>
            </div>

            <div>
              <label htmlFor="setting-telegram" className="block text-sm font-medium text-[#141414]">
                Telegram Username
              </label>
              <input
                id="setting-telegram"
                type="text"
                required
                value={settingsForm.telegramUsername}
                onChange={(e) => setSettingsForm((s) => ({ ...s, telegramUsername: e.target.value }))}
                placeholder="perfumeshop_concierge"
                className="mt-1.5 w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2.5 text-sm text-[#141414] focus:border-[#9E7B3F] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#6B6258]">Without @ symbol.</p>
            </div>
          </div>

          <div className="max-w-[140px]">
            <label htmlFor="setting-currency" className="block text-sm font-medium text-[#141414]">
              Currency Symbol
            </label>
            <input
              id="setting-currency"
              type="text"
              maxLength={4}
              required
              value={settingsForm.currencySymbol}
              onChange={(e) => setSettingsForm((s) => ({ ...s, currencySymbol: e.target.value }))}
              placeholder="$"
              className="mt-1.5 w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2.5 text-sm text-[#141414] focus:border-[#9E7B3F] focus:outline-none"
            />
          </div>

          <div className="border-t border-[#E6DDD0] pt-4">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#141414] px-6 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2C2824] disabled:opacity-60 whitespace-nowrap"
            >
              {savingSettings ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                'Save Settings'
              )}
            </button>
          </div>
        </form>
      )}

      <ProductFormModal
        open={formOpen}
        initialProduct={editingProduct}
        currencySymbol={settings.currencySymbol}
        onClose={() => setFormOpen(false)}
        onSaved={async (saved, mode) => {
          setFormOpen(false);
          setEditingProduct(null);
          await Promise.all([onProductsChanged(), loadStats()]);
          onNotify(
            'success',
            mode === 'created'
              ? `${saved.name} added to your shop.`
              : `${saved.name} updated successfully.`,
          );
        }}
        onError={(msg) => onNotify('error', msg)}
      />

      <ConfirmModal
        open={Boolean(deletingProduct)}
        title="Delete Perfume?"
        description={
          deletingProduct
            ? `This will permanently remove "${deletingProduct.name}" from your customer catalog.`
            : ''
        }
        confirmLabel="Delete Perfume"
        busy={deleteBusy}
        onCancel={() => setDeletingProduct(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}
