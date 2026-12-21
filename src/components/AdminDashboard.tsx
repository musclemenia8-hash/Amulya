import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Database,
  Film,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  RotateCcw,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Users,
  Wallet,
  Boxes,
  Home,
  Images,
  SlidersHorizontal,
} from 'lucide-react';
import { formatINR } from '../data/brandCatalog';
import {
  createReview,
  deleteCategoryDoc,
  deleteDiscountDoc,
  deleteMediaDoc,
  deleteProductDoc,
  deleteReviewDoc,
  fetchAllCustomers,
  fetchAllDiscountsAdmin,
  fetchAllInquiries,
  fetchAllOrders,
  fetchAllReturnsAdmin,
  fetchAllReviewsAdmin,
  fetchCategories,
  fetchMediaLibrary,
  fetchProducts,
  saveCategory,
  saveDiscount,
  saveMediaAsset,
  saveProduct,
  saveSiteSettings,
  seedInitialCatalogToFirestore,
  suggestCategoryFromText,
  updateInquiryStatus,
  updateOrderAdmin,
  updateReturnStatus,
  updateReviewStatus,
} from '../lib/storeService';
import {
  AvailabilityStatus,
  Category,
  DiscountCode,
  HeroSlide,
  Inquiry,
  MediaAsset,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  PromoBanner,
  ReturnRequest,
  Review,
  SiteSettings,
  UserProfile,
} from '../types';
import { AiSmartUpload } from './AiSmartUpload';
import { SafeImage } from './SafeImage';

type AdminSection =
  | 'overview'
  | 'ai-upload'
  | 'products'
  | 'categories'
  | 'product-images'
  | 'product-videos'
  | 'media'
  | 'orders'
  | 'customers'
  | 'payments'
  | 'inventory'
  | 'discounts'
  | 'reviews'
  | 'homepage'
  | 'hero'
  | 'settings';

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'ai-upload', label: 'AI Smart Upload', icon: Sparkles },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'product-images', label: 'Product Images', icon: Images },
  { id: 'product-videos', label: 'Product Videos', icon: Film },
  { id: 'media', label: 'Media Library', icon: ImageIcon },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'discounts', label: 'Discounts', icon: Tag },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'homepage', label: 'Homepage Management', icon: Home },
  { id: 'hero', label: 'Hero Banner Management', icon: SlidersHorizontal },
  { id: 'settings', label: 'Website Settings', icon: Settings },
];

interface AdminDashboardProps {
  settings: SiteSettings;
  adminUser: { uid: string; email: string | null };
  onDataChanged: () => void;
  onExitAdmin: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  settings,
  adminUser,
  onDataChanged,
  onExitAdmin,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequest[]>([]);
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(settings);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [categorySuggestion, setCategorySuggestion] = useState('');

  // Category editor
  const [newCat, setNewCat] = useState<Category>({
    id: '',
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
    order: 6,
    active: true,
  });

  // Media editor
  const [newMedia, setNewMedia] = useState<MediaAsset>({
    id: '',
    fileName: '',
    url: '',
    mediaType: 'image',
    assignedProductId: '',
    assignedCategoryId: '',
    altText: '',
    sortOrder: 100,
    needsConfirmation: true,
  });

  // Discount editor
  const [newDiscount, setNewDiscount] = useState<DiscountCode>({
    id: '',
    code: '',
    description: '',
    discountType: 'percentage',
    value: 10,
    minOrderAmount: 0,
    active: true,
  });

  // Admin review entry
  const [adminRev, setAdminRev] = useState({ productId: '', customerName: '', rating: 5, title: '', comment: '' });

  // Selected product for Product Images grouping view
  const [groupProductId, setGroupProductId] = useState('');

  // Announcements raw string
  const [announcementsText, setAnnouncementsText] = useState(settings.announcements.join('\n'));

  useEffect(() => {
    setSettingsDraft(settings);
    setAnnouncementsText(settings.announcements.join('\n'));
  }, [settings]);

  const loadAll = async () => {
    setBusy(true);
    try {
      const [p, c, m, o, u, d, r, inq, ret] = await Promise.all([
        fetchProducts(true).catch(() => []),
        fetchCategories(true).catch(() => []),
        fetchMediaLibrary().catch(() => []),
        fetchAllOrders().catch(() => []),
        fetchAllCustomers().catch(() => []),
        fetchAllDiscountsAdmin().catch(() => []),
        fetchAllReviewsAdmin().catch(() => []),
        fetchAllInquiries().catch(() => []),
        fetchAllReturnsAdmin().catch(() => []),
      ]);
      setProducts(p);
      setCategories(c);
      setMedia(m);
      setOrders(o);
      setCustomers(u);
      setDiscounts(d);
      setReviews(r);
      setInquiries(inq);
      setReturnsList(ret);
      if (!groupProductId && p.length > 0) setGroupProductId(p[0].id);
      if (!adminRev.productId && p.length > 0) setAdminRev((prev) => ({ ...prev, productId: p[0].id }));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 4500);
  };

  const handleSeed = async () => {
    setBusy(true);
    try {
      const res = await seedInitialCatalogToFirestore();
      flash(`Synced ${res.products} grouped products, ${res.categories} categories, and ${res.media} media records to Firestore.`);
      await loadAll();
      onDataChanged();
    } catch {
      flash('Could not sync initial catalog. Ensure your signed-in email is verified as admin.');
    } finally {
      setBusy(false);
    }
  };

  const startNewProduct = () => {
    setIsNewProduct(true);
    setCategorySuggestion('');
    setEditingProduct({
      id: `aml-${Date.now().toString().slice(-5)}`,
      productCode: `AML-${Math.floor(100 + Math.random() * 899)}`,
      name: '',
      slug: '',
      category: categories[0]?.name || 'Kurtis',
      description: '',
      fabric: '',
      price: 0,
      sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      colors: [''],
      images: [],
      thumbnailUrl: '',
      videoUrl: '',
      stockQuantity: 10,
      availability: 'in_stock',
      status: 'active',
      featured: false,
      newArrival: true,
      bestSeller: false,
      trending: false,
      tags: [],
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setBusy(true);
    try {
      await saveProduct(editingProduct, isNewProduct);
      setEditingProduct(null);
      await loadAll();
      onDataChanged();
      flash('Product saved and synced to the live storefront.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    await deleteProductDoc(id);
    await loadAll();
    onDataChanged();
    flash('Product deleted.');
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setBusy(true);
    try {
      const cleanedAnnouncements = announcementsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);
      await saveSiteSettings({ ...settingsDraft, announcements: cleanedAnnouncements });
      onDataChanged();
      flash('Website settings saved and published.');
    } finally {
      setBusy(false);
    }
  };

  const selectedGroupProduct = products.find((p) => p.id === groupProductId) || products[0];

  const moveProductImage = async (product: Product, idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= product.images.length) return;
    const copy = [...product.images];
    [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
    const updated = { ...product, images: copy, thumbnailUrl: copy[0] || product.thumbnailUrl };
    await saveProduct(updated, false);
    setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
    onDataChanged();
    flash('Gallery order updated.');
  };

  const setProductThumbnail = async (product: Product, url: string) => {
    const updated = { ...product, thumbnailUrl: url };
    await saveProduct(updated, false);
    setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
    onDataChanged();
    flash('Thumbnail updated.');
  };

  const handleAssignVideoToProduct = async (product: Product, videoUrl: string) => {
    const updated = { ...product, videoUrl: videoUrl.trim() };
    await saveProduct(updated, false);
    setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
    onDataChanged();
    flash(`Video updated for ${product.productCode}.`);
  };

  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;
  const awaitingPaymentOrders = orders.filter((o) => o.paymentStatus === 'pending_verification').length;
  const paidRevenue = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((s, o) => s + o.totalAmount, 0);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b hairline-rose mb-6">
        <div>
          <p className="text-[13px] text-[#7D4F4B] font-medium">Protected Admin Panel</p>
          <h1 className="font-serif text-[38px] font-semibold text-[#34231E] leading-tight">
            Amulya Clothing Dashboard
          </h1>
          <p className="text-[14px] text-[#6C534A]">{adminUser.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleSeed}
            className="inline-flex items-center gap-2 gloss-peach px-4 py-2.5 rounded-xl text-[14px] font-semibold text-[#34231E] cursor-pointer disabled:opacity-60"
          >
            <Database size={16} />
            Sync Uploaded Catalog to Firestore
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="px-4 py-2.5 rounded-xl border hairline-rose text-[14px] font-medium text-[#49352F] hover:bg-[#EBC9C5]/40 cursor-pointer"
          >
            Back to Storefront
          </button>
        </div>
      </div>

      {notice && (
        <div className="mb-6 p-4 rounded-xl gloss-peach border hairline-rose text-[14px] font-medium text-[#34231E] flex items-center gap-2">
          <Check size={17} />
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation — All 15 requested sections */}
        <aside className="lg:col-span-3 cream-surface border hairline-rose rounded-2xl p-3 lg:sticky lg:top-32 overflow-x-auto lg:overflow-visible">
          <nav className="flex lg:flex-col gap-1 min-w-max lg:min-w-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[14px] font-medium whitespace-nowrap transition cursor-pointer ${
                    section === item.id
                      ? 'gloss-rose text-[#34231E]'
                      : 'text-[#5D433B] hover:bg-[#EBC9C5]/45'
                  }`}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel Content */}
        <main className="lg:col-span-9 min-w-0 space-y-6">
          {/* AI SMART UPLOAD */}
          {section === 'ai-upload' && (
            <AiSmartUpload
              existingProducts={products}
              existingCategories={categories}
              onPublished={async (summary) => {
                flash(summary);
                await loadAll();
                onDataChanged();
              }}
            />
          )}

          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Catalog Products', value: String(products.length) },
                  { label: 'Media Assets', value: String(media.length) },
                  { label: 'Total Orders', value: String(orders.length) },
                  { label: 'Verified Revenue', value: formatINR(paidRevenue) },
                ].map((kpi) => (
                  <div key={kpi.label} className="cream-surface border hairline-rose rounded-2xl p-5">
                    <p className="text-[13px] text-[#6C534A] mb-1">{kpi.label}</p>
                    <p className="font-serif text-[32px] font-semibold text-[#34231E] tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="cream-surface border hairline-rose rounded-2xl p-6 space-y-3">
                <h2 className="font-serif text-[28px] font-semibold text-[#34231E]">Operational Summary</h2>
                <p className="text-[15px] text-[#49352F]">
                  Orders awaiting prepaid verification: <strong className="tabular-nums">{awaitingPaymentOrders}</strong>
                </p>
                <p className="text-[15px] text-[#49352F]">
                  Customer reviews pending moderation: <strong className="tabular-nums">{pendingReviewsCount}</strong>
                </p>
                <p className="text-[15px] text-[#49352F]">
                  Open return/exchange requests: <strong className="tabular-nums">{returnsList.filter((r) => r.status === 'requested').length}</strong>
                </p>
                <p className="text-[15px] text-[#49352F]">
                  Unread contact inquiries: <strong className="tabular-nums">{inquiries.filter((i) => i.status === 'new').length}</strong>
                </p>
                {products.length === 0 && (
                  <p className="pt-3 text-[15px] text-[#7B4D49] font-medium">
                    Click &ldquo;Sync Uploaded Catalog to Firestore&rdquo; above to persist your logo, 5 categories, 11 strictly grouped products, and 64 media records into Firestore.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 2. PRODUCTS */}
          {section === 'products' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Products ({products.length})</h2>
                <button
                  type="button"
                  onClick={startNewProduct}
                  className="inline-flex items-center gap-2 gloss-rose px-4 py-2.5 rounded-xl text-[14px] font-semibold text-[#34231E] cursor-pointer"
                >
                  <Plus size={16} /> Add Product
                </button>
              </div>

              {editingProduct && (
                <form onSubmit={handleSaveProduct} className="cream-surface border hairline-rose rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-[26px] font-semibold text-[#34231E]">
                      {isNewProduct ? 'New Product' : `Edit ${editingProduct.productCode}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="text-[14px] text-[#6C534A] hover:text-[#34231E] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <input
                      required
                      placeholder="Product ID / Code (e.g. AML-012)"
                      value={editingProduct.productCode}
                      onChange={(e) => setEditingProduct({ ...editingProduct, productCode: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    />
                    <input
                      required
                      placeholder="Product Name"
                      value={editingProduct.name}
                      onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                      className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                    <select
                      value={editingProduct.category}
                      onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                      <option value="Kurtis">Kurtis</option>
                      <option value="Anarkali Suits">Anarkali Suits</option>
                      <option value="Ethnic Wear">Ethnic Wear</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setCategorySuggestion(suggestCategoryFromText(editingProduct.name, editingProduct.description, editingProduct.tags))}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl gloss-peach text-[13px] font-medium text-[#34231E] cursor-pointer"
                    >
                      <Sparkles size={14} /> Suggest Category
                    </button>
                    {categorySuggestion && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct({ ...editingProduct, category: categorySuggestion });
                          setCategorySuggestion('');
                        }}
                        className="text-[13px] text-[#7B4D49] underline text-left cursor-pointer"
                      >
                        Confirm suggestion: {categorySuggestion}
                      </button>
                    )}
                  </div>

                  <textarea
                    required
                    rows={3}
                    placeholder="Product Description"
                    value={editingProduct.description}
                    onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <input
                      required
                      placeholder="Fabric Details"
                      value={editingProduct.fabric}
                      onChange={(e) => setEditingProduct({ ...editingProduct, fabric: e.target.value })}
                      className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    />
                    <input
                      required
                      type="number"
                      min={0}
                      placeholder="Price (INR)"
                      value={editingProduct.price}
                      onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px] tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Discount Price (0 = none)"
                      value={editingProduct.discountedPrice || 0}
                      onChange={(e) => setEditingProduct({ ...editingProduct, discountedPrice: Number(e.target.value) })}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px] tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <input
                      type="number"
                      min={0}
                      placeholder="Stock Quantity"
                      value={editingProduct.stockQuantity}
                      onChange={(e) => setEditingProduct({ ...editingProduct, stockQuantity: Number(e.target.value) })}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px] tabular-nums"
                    />
                    <select
                      value={editingProduct.availability}
                      onChange={(e) => setEditingProduct({ ...editingProduct, availability: e.target.value as AvailabilityStatus })}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    >
                      <option value="in_stock">In Stock</option>
                      <option value="low_stock">Low Stock</option>
                      <option value="out_of_stock">Out of Stock</option>
                    </select>
                    <select
                      value={editingProduct.status}
                      onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value as Product['status'] })}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    >
                      <option value="active">Active (Live)</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      placeholder="Sizes (comma separated)"
                      value={editingProduct.sizes.join(', ')}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          sizes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    />
                    <input
                      placeholder="Colours (comma separated)"
                      value={editingProduct.colors.join(', ')}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          colors: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    />
                  </div>

                  <textarea
                    rows={3}
                    placeholder="Product Image URLs (one per line, strictly grouped to this product)"
                    value={editingProduct.images.join('\n')}
                    onChange={(e) => {
                      const imgs = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean);
                      setEditingProduct({
                        ...editingProduct,
                        images: imgs,
                        thumbnailUrl: editingProduct.thumbnailUrl || imgs[0] || '',
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[13px] font-mono"
                  />

                  <input
                    placeholder="Optional Product Video URL (linked strictly to this Product ID)"
                    value={editingProduct.videoUrl || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, videoUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                  />

                  <div className="flex flex-wrap gap-5 text-[14px]">
                    {[
                      { key: 'featured' as const, label: 'Featured' },
                      { key: 'newArrival' as const, label: 'New Arrival' },
                      { key: 'bestSeller' as const, label: 'Best Seller' },
                      { key: 'trending' as const, label: 'Trending' },
                    ].map((flag) => (
                      <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingProduct[flag.key]}
                          onChange={(e) => setEditingProduct({ ...editingProduct, [flag.key]: e.target.checked })}
                        />
                        {flag.label}
                      </label>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="gloss-rose px-6 py-3 rounded-xl text-[15px] font-semibold text-[#34231E] cursor-pointer"
                  >
                    Save Product
                  </button>
                </form>
              )}

              <div className="cream-surface border hairline-rose rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead className="border-b hairline-rose text-[#6C534A]">
                    <tr>
                      <th className="p-4">Product</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">Price</th>
                      <th className="p-4">Stock</th>
                      <th className="p-4">Photos</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id} className="border-b hairline-rose last:border-b-0">
                        <td className="p-4 flex items-center gap-3 min-w-[240px]">
                          <div className="w-11 h-14 rounded-lg overflow-hidden bg-[#E5D7C2] shrink-0">
                            <SafeImage src={p.thumbnailUrl} alt={p.name} className="w-full h-full object-cover object-top" />
                          </div>
                          <div>
                            <p className="font-semibold text-[#34231E]">{p.name}</p>
                            <p className="text-[12px] text-[#6C534A]">{p.productCode}</p>
                          </div>
                        </td>
                        <td className="p-4 whitespace-nowrap">{p.category}</td>
                        <td className="p-4 tabular-nums whitespace-nowrap">{formatINR(p.price)}</td>
                        <td className="p-4 tabular-nums">{p.stockQuantity}</td>
                        <td className="p-4 tabular-nums">{p.images.length}</td>
                        <td className="p-4 capitalize">{p.status}</td>
                        <td className="p-4 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewProduct(false);
                              setEditingProduct(p);
                            }}
                            className="text-[#7B4D49] font-medium hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="text-[#8E352E] hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CATEGORIES */}
          {section === 'categories' && (
            <div className="space-y-6">
              <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Categories</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveCategory(newCat);
                  setNewCat({ id: '', name: '', slug: '', description: '', imageUrl: '', order: categories.length + 1, active: true });
                  await loadAll();
                  onDataChanged();
                  flash('Category saved.');
                }}
                className="cream-surface border hairline-rose rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <input required placeholder="Category Name" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                <input required placeholder="Image URL" value={newCat.imageUrl} onChange={(e) => setNewCat({ ...newCat, imageUrl: e.target.value })} className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                <input placeholder="Description" value={newCat.description || ''} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                <div className="flex gap-3 items-center">
                  <input type="number" placeholder="Order" value={newCat.order} onChange={(e) => setNewCat({ ...newCat, order: Number(e.target.value) })} className="w-24 px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <button type="submit" className="gloss-rose px-5 py-2.5 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                    Save Category
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map((c) => (
                  <div key={c.id} className="cream-surface border hairline-rose rounded-2xl p-4 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 bg-[#E5D7C2]">
                      <SafeImage src={c.imageUrl} alt={c.name} className="w-full h-full object-cover object-top" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-serif text-[21px] font-semibold truncate">{c.name}</p>
                      <p className="text-[13px] text-[#6C534A]">Order {c.order} · {c.active ? 'Active' : 'Hidden'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCategoryDoc(c.id);
                        await loadAll();
                        onDataChanged();
                      }}
                      aria-label={`Delete ${c.name}`}
                      className="p-2 text-[#8E352E] cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. PRODUCT IMAGES (Intelligent Strict Grouping) */}
          {section === 'product-images' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Grouped Product Images</h2>
                  <p className="text-[14px] text-[#6C534A]">
                    Each garment&apos;s photographs stay strictly grouped under its exact Product ID to prevent cross-product mixing.
                  </p>
                </div>
                <select
                  value={groupProductId}
                  onChange={(e) => setGroupProductId(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.productCode} — {p.name} ({p.images.length})
                    </option>
                  ))}
                </select>
              </div>

              {selectedGroupProduct && (
                <div className="cream-surface border hairline-rose rounded-2xl p-6">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {selectedGroupProduct.images.map((url, idx) => (
                      <div key={`${selectedGroupProduct.id}-${url}-${idx}`} className="border hairline-rose rounded-xl overflow-hidden bg-[#FAF4EC]">
                        <div className="aspect-[3/4] relative">
                          <SafeImage src={url} alt={`${selectedGroupProduct.name} ${idx + 1}`} className="w-full h-full object-cover object-top" />
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-1 text-[12px]">
                          <div className="flex gap-1">
                            <button type="button" onClick={() => moveProductImage(selectedGroupProduct, idx, -1)} aria-label="Move earlier" className="p-1 border hairline-rose rounded cursor-pointer"><ArrowUp size={13} /></button>
                            <button type="button" onClick={() => moveProductImage(selectedGroupProduct, idx, 1)} aria-label="Move later" className="p-1 border hairline-rose rounded cursor-pointer"><ArrowDown size={13} /></button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setProductThumbnail(selectedGroupProduct, url)}
                            className={`px-2 py-1 rounded text-[12px] font-medium cursor-pointer ${
                              selectedGroupProduct.thumbnailUrl === url
                                ? 'bg-[#49352F] text-[#FBF5EC]'
                                : 'bg-[#EBC9C5] text-[#34231E]'
                            }`}
                          >
                            {selectedGroupProduct.thumbnailUrl === url ? 'Thumbnail' : 'Set Cover'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. PRODUCT VIDEOS */}
          {section === 'product-videos' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Product Videos</h2>
                <p className="text-[14px] text-[#6C534A]">
                  Attach each uploaded video URL strictly to its matching Product ID. Videos never appear under a different product.
                </p>
              </div>
              <div className="space-y-3">
                {products.map((p) => (
                  <div key={p.id} className="cream-surface border hairline-rose rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex items-center gap-3 sm:w-64 shrink-0">
                      <div className="w-12 h-14 rounded-lg overflow-hidden bg-[#E5D7C2] shrink-0">
                        <SafeImage src={p.thumbnailUrl} alt={p.name} className="w-full h-full object-cover object-top" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[14px] truncate">{p.name}</p>
                        <p className="text-[12px] text-[#6C534A]">{p.productCode}</p>
                      </div>
                    </div>
                    <input
                      defaultValue={p.videoUrl || ''}
                      placeholder="https://.../product-video.mp4"
                      onBlur={(e) => {
                        if (e.target.value !== (p.videoUrl || '')) {
                          handleAssignVideoToProduct(p, e.target.value);
                        }
                      }}
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. MEDIA LIBRARY */}
          {section === 'media' && (
            <div className="space-y-6">
              <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Media Library ({media.length})</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveMediaAsset({ ...newMedia, id: `media-${Date.now()}` }, true);
                  setNewMedia({ id: '', fileName: '', url: '', mediaType: 'image', assignedProductId: '', assignedCategoryId: '', altText: '', sortOrder: media.length + 1, needsConfirmation: true });
                  await loadAll();
                  flash('Media asset registered.');
                }}
                className="cream-surface border hairline-rose rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
              >
                <input required placeholder="File name" value={newMedia.fileName} onChange={(e) => setNewMedia({ ...newMedia, fileName: e.target.value })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                <input required placeholder="Image or Video URL" value={newMedia.url} onChange={(e) => setNewMedia({ ...newMedia, url: e.target.value })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                <select value={newMedia.mediaType} onChange={(e) => setNewMedia({ ...newMedia, mediaType: e.target.value as 'image' | 'video' })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]">
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                </select>
                <select value={newMedia.assignedProductId || ''} onChange={(e) => setNewMedia({ ...newMedia, assignedProductId: e.target.value, needsConfirmation: !e.target.value })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]">
                  <option value="">Unassigned (Ask for confirmation)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.productCode} — {p.name}</option>
                  ))}
                </select>
                <input placeholder="Alt text" value={newMedia.altText} onChange={(e) => setNewMedia({ ...newMedia, altText: e.target.value })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                <button type="submit" className="gloss-rose px-4 py-2.5 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                  Add to Library
                </button>
              </form>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {media.map((m) => (
                  <div key={m.id} className="cream-surface border hairline-rose rounded-xl overflow-hidden text-[12px]">
                    <div className="aspect-[3/4] bg-[#E5D7C2]">
                      {m.mediaType === 'image' ? (
                        <SafeImage src={m.url} alt={m.altText} className="w-full h-full object-cover object-top" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#34231E] text-[#FBF5EC]">
                          <Film size={24} />
                        </div>
                      )}
                    </div>
                    <div className="p-2 space-y-1">
                      <p className="truncate font-medium">{m.assignedProductId || 'Brand / Unassigned'}</p>
                      {m.needsConfirmation && <p className="text-[#8E352E] font-medium">Needs confirmation</p>}
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteMediaDoc(m.id);
                          await loadAll();
                        }}
                        className="text-[#8E352E] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. ORDERS & 9. PAYMENTS */}
          {(section === 'orders' || section === 'payments') && (
            <div className="space-y-5">
              <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">
                {section === 'orders' ? 'Orders & Returns' : 'Prepaid Payment Verification'}
              </h2>
              {section === 'payments' && (
                <div className="cream-surface border hairline-rose rounded-2xl p-5 text-[15px] text-[#49352F]">
                  <strong>Policy:</strong> COD Not Available — Prepaid Orders Only. Connect your Razorpay or Cashfree server credentials to automate payment confirmation webhooks.
                </div>
              )}
              {orders.length === 0 ? (
                <div className="cream-surface border hairline-rose rounded-2xl p-8 text-[#6C534A]">
                  No orders recorded yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => (
                    <div key={ord.id} className="cream-surface border hairline-rose rounded-2xl p-5 space-y-3">
                      <div className="flex flex-wrap justify-between gap-2 pb-2 border-b hairline-rose">
                        <div>
                          <p className="font-serif text-[22px] font-semibold tabular-nums">{ord.orderNumber}</p>
                          <p className="text-[13px] text-[#6C534A]">{ord.customerName} · {ord.phone} · {ord.city}, {ord.state}</p>
                        </div>
                        <p className="text-[19px] font-semibold tabular-nums">{formatINR(ord.totalAmount)}</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[14px]">
                        <select
                          value={ord.paymentStatus}
                          onChange={async (e) => {
                            const ps = e.target.value as PaymentStatus;
                            await updateOrderAdmin(ord.id, { paymentStatus: ps });
                            setOrders((prev) => prev.map((o) => (o.id === ord.id ? { ...o, paymentStatus: ps } : o)));
                            flash('Payment status updated.');
                          }}
                          className="px-3 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose"
                        >
                          <option value="pending_verification">Pending Verification</option>
                          <option value="paid">Paid (Verified)</option>
                          <option value="failed">Failed</option>
                          <option value="refunded">Refunded</option>
                        </select>
                        <select
                          value={ord.orderStatus}
                          onChange={async (e) => {
                            const os = e.target.value as OrderStatus;
                            await updateOrderAdmin(ord.id, { orderStatus: os });
                            setOrders((prev) => prev.map((o) => (o.id === ord.id ? { ...o, orderStatus: os } : o)));
                            flash('Order status updated.');
                          }}
                          className="px-3 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose"
                        >
                          {['awaiting_payment', 'confirmed', 'packed', 'shipped', 'delivered', 'return_requested', 'returned', 'cancelled'].map((st) => (
                            <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                          ))}
                        </select>
                        <input
                          defaultValue={ord.trackingNumber || ''}
                          placeholder="Tracking number"
                          onBlur={async (e) => {
                            if (e.target.value !== (ord.trackingNumber || '')) {
                              await updateOrderAdmin(ord.id, { trackingNumber: e.target.value });
                              flash('Tracking number saved.');
                            }
                          }}
                          className="px-3 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose"
                        />
                      </div>
                      {ord.paymentReference && (
                        <p className="text-[13px] text-[#5D433B]">Customer Payment Ref: <strong>{ord.paymentReference}</strong></p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {section === 'orders' && returnsList.length > 0 && (
                <div className="space-y-3 pt-4">
                  <h3 className="font-serif text-[26px] font-semibold flex items-center gap-2">
                    <RotateCcw size={20} /> Return &amp; Exchange Requests
                  </h3>
                  {returnsList.map((ret) => (
                    <div key={ret.id} className="cream-surface border hairline-rose rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">{ret.orderNumber} — <span className="capitalize">{ret.requestType}</span></p>
                        <p className="text-[14px] text-[#6C534A]">{ret.reason}</p>
                      </div>
                      <select
                        value={ret.status}
                        onChange={async (e) => {
                          const st = e.target.value as ReturnRequest['status'];
                          await updateReturnStatus(ret.id, st);
                          setReturnsList((prev) => prev.map((r) => (r.id === ret.id ? { ...r, status: st } : r)));
                        }}
                        className="px-3 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                      >
                        <option value="requested">Requested</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 8. CUSTOMERS */}
          {section === 'customers' && (
            <div className="cream-surface border hairline-rose rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-[14px]">
                <thead className="border-b hairline-rose text-[#6C534A]">
                  <tr>
                    <th className="p-4">Name</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Saved Addresses</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.uid} className="border-b hairline-rose last:border-b-0">
                      <td className="p-4 font-medium">{c.name}</td>
                      <td className="p-4">{c.email}</td>
                      <td className="p-4">{c.phone || '—'}</td>
                      <td className="p-4 tabular-nums">{c.savedAddresses?.length || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 10. INVENTORY */}
          {section === 'inventory' && (
            <div className="cream-surface border hairline-rose rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-[14px]">
                <thead className="border-b hairline-rose text-[#6C534A]">
                  <tr>
                    <th className="p-4">Code</th>
                    <th className="p-4">Product</th>
                    <th className="p-4">Stock Qty</th>
                    <th className="p-4">Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b hairline-rose last:border-b-0">
                      <td className="p-4 tabular-nums">{p.productCode}</td>
                      <td className="p-4 font-medium">{p.name}</td>
                      <td className="p-4">
                        <input
                          type="number"
                          min={0}
                          defaultValue={p.stockQuantity}
                          onBlur={async (e) => {
                            const qty = Math.max(0, Number(e.target.value) || 0);
                            const avail: AvailabilityStatus = qty === 0 ? 'out_of_stock' : qty <= 5 ? 'low_stock' : 'in_stock';
                            const updated = { ...p, stockQuantity: qty, availability: avail };
                            await saveProduct(updated, false);
                            setProducts((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
                            flash(`Updated stock for ${p.productCode}.`);
                          }}
                          className="w-24 px-3 py-1.5 rounded-lg bg-[#FAF4EC] border hairline-rose tabular-nums"
                        />
                      </td>
                      <td className="p-4 capitalize">{p.availability.replace(/_/g, ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 11. DISCOUNTS */}
          {section === 'discounts' && (
            <div className="space-y-6">
              <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Discount Codes</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveDiscount(newDiscount);
                  setNewDiscount({ id: '', code: '', description: '', discountType: 'percentage', value: 10, minOrderAmount: 0, active: true });
                  await loadAll();
                  flash('Discount code saved.');
                }}
                className="cream-surface border hairline-rose rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <input required placeholder="CODE (e.g. WELCOME10)" value={newDiscount.code} onChange={(e) => setNewDiscount({ ...newDiscount, code: e.target.value.toUpperCase() })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose uppercase" />
                <input required placeholder="Description" value={newDiscount.description} onChange={(e) => setNewDiscount({ ...newDiscount, description: e.target.value })} className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                <select value={newDiscount.discountType} onChange={(e) => setNewDiscount({ ...newDiscount, discountType: e.target.value as 'percentage' | 'fixed' })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed INR</option>
                </select>
                <input type="number" min={0} placeholder="Value" value={newDiscount.value} onChange={(e) => setNewDiscount({ ...newDiscount, value: Number(e.target.value) })} className="px-3.5 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose tabular-nums" />
                <button type="submit" className="gloss-rose px-4 py-2.5 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                  Save Code
                </button>
              </form>
              <div className="space-y-3">
                {discounts.map((d) => (
                  <div key={d.id} className="cream-surface border hairline-rose rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-[#34231E]">{d.code}</p>
                      <p className="text-[14px] text-[#6C534A]">{d.description} ({d.discountType === 'percentage' ? `${d.value}%` : formatINR(d.value)})</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDiscountDoc(d.id);
                        await loadAll();
                      }}
                      className="text-[#8E352E] cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 12. REVIEWS */}
          {section === 'reviews' && (
            <div className="space-y-6">
              <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Customer Reviews Moderation</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await createReview(
                    {
                      productId: adminRev.productId,
                      userId: adminUser.uid,
                      customerName: adminRev.customerName,
                      rating: adminRev.rating,
                      title: adminRev.title,
                      comment: adminRev.comment,
                      verifiedPurchase: true,
                      status: 'approved',
                    },
                    true
                  );
                  setAdminRev({ ...adminRev, customerName: '', title: '', comment: '' });
                  await loadAll();
                  flash('Verified customer review added.');
                }}
                className="cream-surface border hairline-rose rounded-2xl p-6 space-y-3"
              >
                <p className="font-semibold text-[#34231E]">Record Genuine Verified Review</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select value={adminRev.productId} onChange={(e) => setAdminRev({ ...adminRev, productId: e.target.value })} className="px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]">
                    {products.map((p) => <option key={p.id} value={p.id}>{p.productCode} — {p.name}</option>)}
                  </select>
                  <input required placeholder="Customer Name" value={adminRev.customerName} onChange={(e) => setAdminRev({ ...adminRev, customerName: e.target.value })} className="px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                  <input type="number" min={1} max={5} value={adminRev.rating} onChange={(e) => setAdminRev({ ...adminRev, rating: Number(e.target.value) })} className="px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                </div>
                <input required placeholder="Review Title" value={adminRev.title} onChange={(e) => setAdminRev({ ...adminRev, title: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                <textarea required rows={2} placeholder="Actual customer quote" value={adminRev.comment} onChange={(e) => setAdminRev({ ...adminRev, comment: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                <button type="submit" className="gloss-rose px-5 py-2.5 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                  Publish Verified Review
                </button>
              </form>

              <div className="space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-[#6C534A]">No customer reviews submitted yet.</p>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="cream-surface border hairline-rose rounded-xl p-4 flex flex-wrap justify-between gap-3">
                      <div className="max-w-xl">
                        <p className="font-semibold">{r.customerName} · {r.rating}/5 · <span className="capitalize">{r.status}</span></p>
                        <p className="text-[15px] font-serif">{r.title}</p>
                        <p className="text-[14px] text-[#5D433B]">{r.comment}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={async () => { await updateReviewStatus(r.id, 'approved'); await loadAll(); }} className="px-3 py-1.5 rounded-lg gloss-peach text-[13px] font-medium cursor-pointer">Approve</button>
                        <button type="button" onClick={async () => { await updateReviewStatus(r.id, 'rejected'); await loadAll(); }} className="px-3 py-1.5 rounded-lg border hairline-rose text-[13px] cursor-pointer">Reject</button>
                        <button type="button" onClick={async () => { await deleteReviewDoc(r.id); await loadAll(); }} className="text-[#8E352E] p-1 cursor-pointer"><Trash2 size={15} /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 13. HOMEPAGE MANAGEMENT */}
          {section === 'homepage' && (
            <div className="space-y-6">
              <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Homepage Management</h2>
              <div className="cream-surface border hairline-rose rounded-2xl p-6 space-y-4">
                <label className="block text-[14px] font-semibold">Brand Introduction Copy</label>
                <textarea
                  rows={4}
                  value={settingsDraft.brandIntro || ''}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, brandIntro: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
                />
                <h3 className="font-serif text-[24px] font-semibold pt-2">Promotional Banners</h3>
                {settingsDraft.promoBanners.map((b: PromoBanner, idx: number) => (
                  <div key={b.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#FAF4EC] border hairline-rose">
                    <input value={b.title} onChange={(e) => {
                      const next = [...settingsDraft.promoBanners];
                      next[idx] = { ...b, title: e.target.value };
                      setSettingsDraft({ ...settingsDraft, promoBanners: next });
                    }} placeholder="Banner Title" className="px-3 py-2 rounded-lg border hairline-rose" />
                    <input value={b.imageUrl} onChange={(e) => {
                      const next = [...settingsDraft.promoBanners];
                      next[idx] = { ...b, imageUrl: e.target.value };
                      setSettingsDraft({ ...settingsDraft, promoBanners: next });
                    }} placeholder="Image URL" className="px-3 py-2 rounded-lg border hairline-rose" />
                    <input value={b.subtitle} onChange={(e) => {
                      const next = [...settingsDraft.promoBanners];
                      next[idx] = { ...b, subtitle: e.target.value };
                      setSettingsDraft({ ...settingsDraft, promoBanners: next });
                    }} placeholder="Subtitle" className="sm:col-span-2 px-3 py-2 rounded-lg border hairline-rose" />
                    <label className="inline-flex items-center gap-2 text-[14px]">
                      <input type="checkbox" checked={b.active} onChange={(e) => {
                        const next = [...settingsDraft.promoBanners];
                        next[idx] = { ...b, active: e.target.checked };
                        setSettingsDraft({ ...settingsDraft, promoBanners: next });
                      }} /> Active
                    </label>
                  </div>
                ))}
                <button type="button" onClick={() => handleSaveSettings()} className="gloss-rose px-6 py-3 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                  Save Homepage Content
                </button>
              </div>
            </div>
          )}

          {/* 14. HERO BANNER MANAGEMENT */}
          {section === 'hero' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Hero Video / Banner Slides</h2>
                <button
                  type="button"
                  onClick={() =>
                    setSettingsDraft({
                      ...settingsDraft,
                      heroSlides: [
                        ...settingsDraft.heroSlides,
                        {
                          id: `hero-${Date.now()}`,
                          title: 'New Campaign',
                          subtitle: '',
                          mediaType: 'video',
                          mediaUrl: '',
                          posterUrl: '/assets/aistudio/IMG-20261219-WA0013_cdc0d24e.jpg',
                          ctaLabel: 'Explore Collection',
                          targetCategory: 'Kurtis',
                        },
                      ],
                    })
                  }
                  className="gloss-peach px-4 py-2 rounded-xl text-[14px] font-semibold cursor-pointer"
                >
                  + Add Slide
                </button>
              </div>

              <div className="space-y-4">
                {settingsDraft.heroSlides.map((slide: HeroSlide, idx: number) => (
                  <div key={slide.id} className="cream-surface border hairline-rose rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input value={slide.title} onChange={(e) => {
                      const next = [...settingsDraft.heroSlides];
                      next[idx] = { ...slide, title: e.target.value };
                      setSettingsDraft({ ...settingsDraft, heroSlides: next });
                    }} placeholder="Headline" className="px-3.5 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                    <select value={slide.mediaType} onChange={(e) => {
                      const next = [...settingsDraft.heroSlides];
                      next[idx] = { ...slide, mediaType: e.target.value as 'video' | 'image' };
                      setSettingsDraft({ ...settingsDraft, heroSlides: next });
                    }} className="px-3.5 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose">
                      <option value="image">Image Slide</option>
                      <option value="video">Uploaded Video Slide</option>
                    </select>
                    <input value={slide.mediaUrl} onChange={(e) => {
                      const next = [...settingsDraft.heroSlides];
                      next[idx] = { ...slide, mediaUrl: e.target.value };
                      setSettingsDraft({ ...settingsDraft, heroSlides: next });
                    }} placeholder="Video MP4 or Image URL" className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                    <input value={slide.posterUrl} onChange={(e) => {
                      const next = [...settingsDraft.heroSlides];
                      next[idx] = { ...slide, posterUrl: e.target.value };
                      setSettingsDraft({ ...settingsDraft, heroSlides: next });
                    }} placeholder="Poster Fallback Image URL" className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                    <input value={slide.subtitle} onChange={(e) => {
                      const next = [...settingsDraft.heroSlides];
                      next[idx] = { ...slide, subtitle: e.target.value };
                      setSettingsDraft({ ...settingsDraft, heroSlides: next });
                    }} placeholder="Subtitle" className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                    <button
                      type="button"
                      onClick={() => setSettingsDraft({ ...settingsDraft, heroSlides: settingsDraft.heroSlides.filter((_, i) => i !== idx) })}
                      className="text-left text-[13px] text-[#8E352E] cursor-pointer"
                    >
                      Remove Slide
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => handleSaveSettings()} className="gloss-rose px-6 py-3 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                Publish Hero Slides
              </button>
            </div>
          )}

          {/* 15. WEBSITE SETTINGS & CONTACT INQUIRIES */}
          {section === 'settings' && (
            <div className="space-y-8">
              <form onSubmit={handleSaveSettings} className="cream-surface border hairline-rose rounded-2xl p-6 space-y-4">
                <h2 className="font-serif text-[32px] font-semibold text-[#34231E]">Website Settings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input value={settingsDraft.address} onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })} placeholder="Business Address" className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <input value={settingsDraft.verifiedPhone || ''} onChange={(e) => setSettingsDraft({ ...settingsDraft, verifiedPhone: e.target.value })} placeholder="Verified Phone Number" className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <label className="inline-flex items-center gap-2 text-[14px]">
                    <input type="checkbox" checked={settingsDraft.phoneVerified} onChange={(e) => setSettingsDraft({ ...settingsDraft, phoneVerified: e.target.checked })} />
                    Publish phone publicly (only enable once confirmed)
                  </label>
                  <input value={settingsDraft.email || ''} onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })} placeholder="Business Email" className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <input value={settingsDraft.whatsapp || ''} onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsapp: e.target.value })} placeholder="Verified WhatsApp Number" className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <input value={settingsDraft.instagramUrl || ''} onChange={(e) => setSettingsDraft({ ...settingsDraft, instagramUrl: e.target.value })} placeholder="Instagram URL" className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <input value={settingsDraft.facebookUrl || ''} onChange={(e) => setSettingsDraft({ ...settingsDraft, facebookUrl: e.target.value })} placeholder="Facebook URL" className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <input type="number" min={0} value={settingsDraft.shippingFee} onChange={(e) => setSettingsDraft({ ...settingsDraft, shippingFee: Number(e.target.value) })} placeholder="Shipping Fee (INR)" className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                  <input type="number" min={0} value={settingsDraft.freeShippingThreshold} onChange={(e) => setSettingsDraft({ ...settingsDraft, freeShippingThreshold: Number(e.target.value) })} placeholder="Free Shipping Above (INR)" className="px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose" />
                </div>
                <textarea rows={3} value={announcementsText} onChange={(e) => setAnnouncementsText(e.target.value)} placeholder="Announcement bar messages (one per line)" className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                <textarea rows={3} value={settingsDraft.returnPolicyText || ''} onChange={(e) => setSettingsDraft({ ...settingsDraft, returnPolicyText: e.target.value })} placeholder="14 Days Return & Exchange Policy terms" className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
                <button type="submit" disabled={busy} className="gloss-rose px-6 py-3 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                  Save Website Settings
                </button>
              </form>

              <div className="space-y-3">
                <h3 className="font-serif text-[26px] font-semibold flex items-center gap-2">
                  <MessageSquare size={20} /> Contact Inquiries ({inquiries.length})
                </h3>
                {inquiries.length === 0 ? (
                  <p className="text-[#6C534A]">No customer inquiries yet.</p>
                ) : (
                  inquiries.map((inq) => (
                    <div key={inq.id} className="cream-surface border hairline-rose rounded-xl p-4 flex flex-wrap justify-between gap-3">
                      <div>
                        <p className="font-semibold">{inq.name} · {inq.phone} {inq.email ? `· ${inq.email}` : ''}</p>
                        <p className="text-[14px] text-[#49352F] mt-1">{inq.message}</p>
                      </div>
                      <select
                        value={inq.status}
                        onChange={async (e) => {
                          const st = e.target.value as Inquiry['status'];
                          await updateInquiryStatus(inq.id, st);
                          setInquiries((prev) => prev.map((x) => (x.id === inq.id ? { ...x, status: st } : x)));
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FAF4EC] border hairline-rose text-[13px] self-start"
                      >
                        <option value="new">New</option>
                        <option value="replied">Replied</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
