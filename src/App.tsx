import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { ArrowRight, ChevronDown, Heart, Play, Star } from 'lucide-react';
import {
  DEFAULT_BRAND_INTRO,
  DEFAULT_SITE_SETTINGS,
  getEffectivePrice,
  HERO_VIDEO_ROSE_KURTI,
  HERO_VIDEO_STEEL_ANARKALI,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
} from './data/brandCatalog';
import { auth, googleProvider, OWNER_ADMIN_EMAIL, testConnection } from './lib/firebase';
import {
  ensureUserProfile,
  fetchApprovedReviews,
  fetchCategories,
  fetchProducts,
  fetchSiteSettings,
  fetchUserWishlist,
  toggleWishlistInFirestore,
} from './lib/storeService';
import { AppView, CartItem, Category, Product, Review, SiteSettings, SpinReward, UserProfile } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderAndAnnouncement } from './components/HeaderAndAnnouncement';
import { HeroVideoSlider } from './components/HeroVideoSlider';
import { ProductCard } from './components/ProductCard';
import { FloatingBottomNav } from './components/FloatingBottomNav';
import { ProductDetailView, QuickViewModal } from './components/ProductDetailView';
import { CartDrawer, CheckoutView } from './components/CartAndCheckout';
import { AccountView } from './components/AccountView';
import { Footer, InfoPages } from './components/InfoPages';
import { AdminDashboard } from './components/AdminDashboard';
import { SafeImage } from './components/SafeImage';
import { SpinTheWheelModal, SpinTheWheelSection } from './components/SpinTheWheel';

const CART_STORAGE_KEY = 'amulya_cart_v1';
const WISHLIST_STORAGE_KEY = 'amulya_wishlist_v1';

function AmulyaApp() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [reviews, setReviews] = useState<Review[]>([]);

  const [view, setView] = useState<AppView>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>('featured');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [spinModalOpen, setSpinModalOpen] = useState(false);
  const [visibleCategoryCards, setVisibleCategoryCards] = useState(4);
  const [appliedSpinCoupon, setAppliedSpinCoupon] = useState<string>('');
  const categoryStripRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ isDown: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [toast, setToast] = useState<string>('');

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const refreshCatalog = async () => {
    const [s, c, p, r] = await Promise.all([
      fetchSiteSettings(),
      fetchCategories(false),
      fetchProducts(false),
      fetchApprovedReviews(),
    ]);
    setSettings(s);
    setCategories(c);
    setProducts(p);
    setReviews(r);
  };

  useEffect(() => {
    testConnection();
    refreshCatalog();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u && u.emailVerified) {
        try {
          const [prof, cloudWish] = await Promise.all([
            ensureUserProfile(u),
            fetchUserWishlist(u.uid).catch(() => []),
          ]);
          setProfile(prof);
          if (cloudWish.length > 0) {
            setWishlist((prev) => Array.from(new Set([...prev, ...cloudWish])));
          }
        } catch (err) {
          console.warn('Profile load deferred:', err);
        }
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, []);

  const navigate = (nextView: AppView, category?: string) => {
    if (nextView === 'admin' && !isAdmin) {
      showToast('Admin access requires verified owner sign-in.');
      setView('account');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setView(nextView);
    if (category) {
      setSelectedCategory(category);
      setSearchQuery('');
    } else if (nextView === 'shop') {
      setSelectedCategory('All');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewProduct = (product: Product) => {
    setActiveProduct(product);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in to Amulya Clothing.');
    } catch {
      showToast('Sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('home');
    showToast('Signed out.');
  };

  const handleToggleWishlist = async (productId: string) => {
    const exists = wishlist.includes(productId);
    setWishlist((prev) => (exists ? prev.filter((id) => id !== productId) : [...prev, productId]));
    showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
    if (user && user.emailVerified) {
      try {
        await toggleWishlistInFirestore(user.uid, productId, !exists);
      } catch {
        // local state remains responsive
      }
    }
  };

  const handleAddToCart = (
    product: Product,
    size?: string,
    color?: string,
    openDrawer = false,
    quantity = 1
  ) => {
    const resolvedSize = size || product.sizes[0] || 'M';
    const resolvedColor = color ?? (product.colors[0] || '');
    const key = `${product.id}__${resolvedSize}__${resolvedColor}`;
    const price = getEffectivePrice(product);
    const originalPrice = product.price > price ? product.price : undefined;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(20, next[idx].quantity + quantity) };
        return next;
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productCode: product.productCode,
          name: product.name,
          price,
          originalPrice,
          imageUrl: product.thumbnailUrl || product.images[0],
          size: resolvedSize,
          color: resolvedColor,
          quantity: Math.max(1, Math.min(20, quantity)),
        },
      ];
    });
    showToast(`Added "${product.name}" to cart.`);
    if (openDrawer) setCartOpen(true);
  };

  const handleBuyNow = (
    product: Product,
    size?: string,
    color?: string,
    quantity = 1
  ) => {
    handleAddToCart(product, size, color, false, quantity);
    setView('checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplySpinCoupon = (code: string, reward: SpinReward) => {
    setAppliedSpinCoupon(code);
    showToast(`Coupon ${code} (${reward.shortLabel}) ready for checkout.`);
    if (cart.length > 0) {
      setView('checkout');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setView('shop');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  // Distinct homepage product collections to avoid repetition across consecutive sections
  const newArrivals = useMemo(() => {
    const flagged = products.filter((p) => p.newArrival);
    return (flagged.length >= 4 ? flagged : products).slice(0, 4);
  }, [products]);

  const bestSellers = useMemo(() => {
    const usedIds = new Set(newArrivals.map((p) => p.id));
    const distinct = products.filter((p) => p.bestSeller && !usedIds.has(p.id));
    const fallback = products.filter((p) => !usedIds.has(p.id) && !distinct.some((d) => d.id === p.id));
    return [...distinct, ...fallback].slice(0, 4);
  }, [products, newArrivals]);

  const trendingProducts = useMemo(() => {
    const usedIds = new Set([...newArrivals, ...bestSellers].map((p) => p.id));
    const distinct = products.filter((p) => !usedIds.has(p.id));
    return distinct.length > 0 ? distinct.slice(0, 4) : products.filter((p) => p.trending).slice(0, 4);
  }, [products, newArrivals, bestSellers]);

  const filteredShopProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory === 'New Arrivals') {
      list = list.filter((p) => p.newArrival);
    } else if (selectedCategory === 'Best Sellers') {
      list = list.filter((p) => p.bestSeller);
    } else if (selectedCategory === 'Trending Collection') {
      list = list.filter((p) => p.trending);
    } else if (selectedCategory !== 'All') {
      const targetCat = selectedCategory.toLowerCase();
      list = list.filter(
        (p) =>
          p.category.toLowerCase() === targetCat ||
          (Array.isArray(p.categories) && p.categories.some((c) => c.toLowerCase() === targetCat))
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (Array.isArray(p.categories) && p.categories.some((c) => c.toLowerCase().includes(q))) ||
          p.description.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.productCode.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (sortBy === 'price-asc') list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    if (sortBy === 'price-desc') list.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    if (sortBy === 'newest') list.sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
    return list;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist]
  );

  const activePromo = settings.promoBanners.find((b) => b.active);

  const roseProduct = useMemo(() => products.find((p) => p.id === 'aml-001') || products[0], [products]);
  const steelProduct = useMemo(() => products.find((p) => p.id === 'aml-002') || products[1], [products]);

  const displayedCategoryCards = categories.slice(0, visibleCategoryCards);
  const hasMoreCategories = visibleCategoryCards < categories.length;

  // Keep Video 1 looping cleanly before its 00:08 end frame
  const handleRoseVideoTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    if (e.currentTarget.currentTime >= 6.4) {
      e.currentTarget.currentTime = 0;
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <HeaderAndAnnouncement
        settings={settings}
        currentView={view}
        onNavigate={navigate}
        cartCount={cartCount}
        wishlistCount={wishlist.length}
        onOpenCart={() => setCartOpen(true)}
        searchQuery={searchQuery}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          setSelectedCategory('All');
          setView('shop');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        isSignedIn={Boolean(user)}
        isAdmin={isAdmin}
      />

      <main className="flex-1">
        {/* HOME VIEW */}
        {view === 'home' && (
          <div className="animate-fade-in">
            {/* 6. Compact 16:9 Hero Video Showcase */}
            <HeroVideoSlider
              slides={settings.heroSlides}
              onExplore={(cat) => navigate('shop', cat === 'All' ? undefined : cat)}
            />

            {/* 5. Circular Category / Collection Strip — Single horizontal row, 3 visible on mobile */}
            <section className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-6">
              <div className="text-center mb-6 sm:mb-8">
                <p className="text-[12px] font-semibold tracking-[0.16em] uppercase text-[#A95F59] mb-1.5">
                  Signature Collections
                </p>
                <h2 className="font-serif text-[30px] sm:text-[40px] font-semibold text-[#362620] leading-tight">
                  Explore by Silhouette
                </h2>
              </div>

              <div
                ref={categoryStripRef}
                onMouseDown={(e) => {
                  const el = categoryStripRef.current;
                  if (!el) return;
                  dragStateRef.current = {
                    isDown: true,
                    startX: e.pageX - el.offsetLeft,
                    scrollLeft: el.scrollLeft,
                    moved: false,
                  };
                }}
                onMouseLeave={() => {
                  dragStateRef.current.isDown = false;
                }}
                onMouseUp={() => {
                  dragStateRef.current.isDown = false;
                }}
                onMouseMove={(e) => {
                  const el = categoryStripRef.current;
                  if (!dragStateRef.current.isDown || !el) return;
                  e.preventDefault();
                  const x = e.pageX - el.offsetLeft;
                  const walk = x - dragStateRef.current.startX;
                  if (Math.abs(walk) > 6) dragStateRef.current.moved = true;
                  el.scrollLeft = dragStateRef.current.scrollLeft - walk;
                }}
                className="flex flex-nowrap gap-3 sm:gap-6 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory cursor-grab active:cursor-grabbing select-none pb-2"
                aria-label="Browse collections horizontally"
              >
                {categories.map((cat) => (
                  <button
                    key={`circle-${cat.id}`}
                    type="button"
                    onClick={() => {
                      if (dragStateRef.current.moved) {
                        dragStateRef.current.moved = false;
                        return;
                      }
                      navigate('shop', cat.name);
                    }}
                    className="group flex flex-col items-center text-center cursor-pointer shrink-0 snap-start w-[calc((100%-24px)/3)] sm:w-[calc((100%-72px)/4)] lg:w-[calc((100%-120px)/6)] min-w-[96px]"
                  >
                    <div className="w-full max-w-[148px] aspect-square rounded-full overflow-hidden border-[2.5px] sm:border-[3px] border-[#D9C3A2] p-1 sm:p-1.5 bg-[#F5EBDD] shadow-xs transition-transform duration-300 group-hover:scale-[1.04]">
                      <div className="w-full h-full rounded-full overflow-hidden bg-[#DECAB0]">
                        <SafeImage
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="w-full h-full object-cover object-top pointer-events-none"
                        />
                      </div>
                    </div>
                    <span className="font-serif text-[14.5px] sm:text-[18px] font-semibold text-[#362620] mt-2 sm:mt-2.5 leading-snug group-hover:text-[#A95F59] transition-colors w-full px-0.5">
                      {cat.name}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* 7. Shop by Category Cards — Dark Peach Rose lower section + Load More */}
            <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
              <div className="flex items-end justify-between gap-4 mb-7">
                <div>
                  <h2 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#362620] leading-tight">
                    Shop by Category
                  </h2>
                  <p className="text-[14.5px] sm:text-[15.5px] text-[#6A5248] mt-1">
                    Curated Indian ethnic fashion crafted in timeless luxury hues
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('shop')}
                  className="hidden sm:inline-flex items-center gap-1.5 text-[15px] font-medium text-[#A95F59] hover:text-[#362620] cursor-pointer whitespace-nowrap"
                >
                  View All <ArrowRight size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {displayedCategoryCards.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate('shop', cat.name)}
                    className="group text-left rounded-[22px] overflow-hidden border hairline-rose shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col bg-[#C98278]"
                  >
                    <div className="aspect-[3/4] w-full overflow-hidden bg-[#DECAB0]">
                      <SafeImage
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="gloss-peach px-3.5 py-4 sm:px-5 sm:py-5 text-center border-t border-[#F5EBDD]/25">
                      <h3 className="font-serif text-[20px] sm:text-[24px] font-semibold text-[#F5EBDD] leading-tight">
                        {cat.name}
                      </h3>
                      <p className="text-[12px] sm:text-[13px] text-[#F5EBDD]/88 mt-1 tracking-[0.04em] uppercase">
                        Explore Edit →
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {hasMoreCategories && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCategoryCards((c) => c + 4)}
                    className="gloss-rose px-8 py-3 rounded-xl text-[14.5px] font-semibold tracking-[0.06em] text-[#F5EBDD] hover:brightness-105 transition cursor-pointer inline-flex items-center gap-2"
                  >
                    <span>LOAD MORE</span>
                    <ChevronDown size={16} />
                  </button>
                </div>
              )}
            </section>

            {/* 8. Video Storytelling Section — immediately after Shop by Category */}
            <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="cream-surface border hairline-rose rounded-[24px] overflow-hidden shadow-sm">
                  <div className="aspect-[16/9] bg-[#32231D] relative overflow-hidden">
                    <video
                      src={HERO_VIDEO_ROSE_KURTI}
                      poster="/assets/aistudio/IMG-20261219-WA0013_cdc0d24e.jpg"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      onTimeUpdate={handleRoseVideoTimeUpdate}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[12px] font-semibold tracking-[0.12em] uppercase text-[#A95F59]">
                        Editorial Film
                      </p>
                      <h3 className="font-serif text-[23px] font-semibold text-[#362620] leading-tight">
                        Soft Dusty Rose. Effortless Poise.
                      </h3>
                    </div>
                    {roseProduct && (
                      <button
                        type="button"
                        onClick={() => handleViewProduct(roseProduct)}
                        className="shrink-0 gloss-peach px-4 py-2 rounded-xl text-[13px] font-semibold text-[#F5EBDD] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Play size={13} /> Shop Look
                      </button>
                    )}
                  </div>
                </div>

                <div className="cream-surface border hairline-rose rounded-[24px] overflow-hidden shadow-sm">
                  <div className="aspect-[16/9] bg-[#32231D] relative overflow-hidden">
                    <video
                      src={HERO_VIDEO_STEEL_ANARKALI}
                      poster="/assets/aistudio/IMG-20261219-WA0068_75750bc6.jpg"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="none"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[12px] font-semibold tracking-[0.12em] uppercase text-[#A95F59]">
                        Festive Showcase
                      </p>
                      <h3 className="font-serif text-[23px] font-semibold text-[#362620] leading-tight">
                        Regal Tissue Silk in Motion.
                      </h3>
                    </div>
                    {steelProduct && (
                      <button
                        type="button"
                        onClick={() => handleViewProduct(steelProduct)}
                        className="shrink-0 gloss-peach px-4 py-2 rounded-xl text-[13px] font-semibold text-[#F5EBDD] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Play size={13} /> Shop Look
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* 9. New Arrivals — 4 Products Initially with BUY NOW + ADD TO CART */}
            {newArrivals.length > 0 && (
              <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="flex items-end justify-between gap-4 mb-7">
                  <div>
                    <p className="text-[12px] font-semibold tracking-[0.14em] uppercase text-[#A95F59] mb-1">
                      Freshly Curated
                    </p>
                    <h2 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#362620] leading-tight">
                      New Arrivals
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('shop', 'New Arrivals')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#A95F59] hover:text-[#362620] cursor-pointer whitespace-nowrap"
                  >
                    View All <ArrowRight size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                  {newArrivals.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      isWishlisted={wishlist.includes(p.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onViewProduct={handleViewProduct}
                      onQuickView={setQuickViewProduct}
                      onBuyNow={(prod) => handleBuyNow(prod)}
                      onAddToCart={(prod) => handleAddToCart(prod, undefined, undefined, false)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 14. Promotional Video Between Shopping Sections */}
            <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="relative aspect-[16/9] max-h-[460px] w-full rounded-[28px] overflow-hidden border hairline-rose shadow-md bg-[#32231D]">
                <video
                  src={HERO_VIDEO_STEEL_ANARKALI}
                  poster="/assets/aistudio/IMG-20261219-WA0068_75750bc6.jpg"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="none"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#241612]/75 via-[#241612]/18 to-transparent" />
                <div className="absolute left-5 right-5 bottom-5 sm:left-10 sm:bottom-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-[12px] tracking-[0.16em] uppercase text-[#D9C3A2] font-semibold">
                      Amulya Atelier
                    </p>
                    <h3 className="font-serif text-[26px] sm:text-[38px] font-medium text-[#F5EBDD] leading-tight">
                      Where Heritage Meets Contemporary Grace
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('shop', 'Anarkali Suits')}
                    className="self-start sm:self-auto gloss-peach px-6 py-2.5 rounded-xl text-[14px] font-semibold text-[#F5EBDD] cursor-pointer whitespace-nowrap"
                  >
                    Explore Anarkalis
                  </button>
                </div>
              </div>
            </section>

            {/* 10. Best Sellers — 4 Different Products (Zero Overlap with New Arrivals) */}
            {bestSellers.length > 0 && (
              <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="flex items-end justify-between gap-4 mb-7">
                  <div>
                    <p className="text-[12px] font-semibold tracking-[0.14em] uppercase text-[#A95F59] mb-1">
                      Most Admired
                    </p>
                    <h2 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#362620] leading-tight">
                      Best Sellers
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('shop', 'Best Sellers')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#A95F59] hover:text-[#362620] cursor-pointer whitespace-nowrap"
                  >
                    View All <ArrowRight size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                  {bestSellers.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      isWishlisted={wishlist.includes(p.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onViewProduct={handleViewProduct}
                      onQuickView={setQuickViewProduct}
                      onBuyNow={(prod) => handleBuyNow(prod)}
                      onAddToCart={(prod) => handleAddToCart(prod, undefined, undefined, false)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 15. Premium Discount Banner */}
            <section className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="gloss-peach border border-[#D9C3A2]/70 rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-md">
                <div className="lg:col-span-7 p-8 sm:p-11 flex flex-col justify-center gap-3.5">
                  <p className="text-[12.5px] font-semibold tracking-[0.16em] uppercase text-[#F5EBDD]/90">
                    {activePromo?.subtitle || 'DISCOVER EXCLUSIVE OFFERS'}
                  </p>
                  <h2 className="font-serif text-[34px] sm:text-[46px] font-semibold text-[#F5EBDD] leading-[1.06]">
                    {activePromo?.title || 'EXCLUSIVE STYLE. SPECIAL PRIVILEGES.'}
                  </h2>
                  <p className="text-[15.5px] text-[#F5EBDD]/92 max-w-lg leading-relaxed">
                    Festive pricing now active across our entire curated ethnic collection — MRP ₹2,500–₹2,700 now offered at ₹1,500–₹1,600.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => navigate('shop', activePromo?.targetCategory || 'All')}
                      className="px-7 py-3 rounded-xl bg-[#49362E] text-[#F5EBDD] text-[14.5px] font-semibold tracking-[0.06em] uppercase hover:bg-[#32231D] transition cursor-pointer"
                    >
                      {activePromo?.ctaLabel || 'SHOP NOW'}
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto min-h-[260px] max-h-[380px] overflow-hidden">
                  <SafeImage
                    src={activePromo?.imageUrl || '/assets/aistudio/IMG-20261219-WA0052_2da1d0d9.jpg'}
                    alt="Amulya Clothing exclusive offers"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            </section>

            {/* Remaining Trending Ensembles */}
            {trendingProducts.length > 0 && (
              <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="flex items-end justify-between gap-4 mb-7">
                  <h2 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#362620]">
                    Festive Highlights
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('shop')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#A95F59] hover:text-[#362620] cursor-pointer whitespace-nowrap"
                  >
                    View All <ArrowRight size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                  {trendingProducts.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      isWishlisted={wishlist.includes(p.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onViewProduct={handleViewProduct}
                      onQuickView={setQuickViewProduct}
                      onBuyNow={(prod) => handleBuyNow(prod)}
                      onAddToCart={(prod) => handleAddToCart(prod, undefined, undefined, false)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Brand Introduction */}
            <section className="max-w-[880px] mx-auto px-4 sm:px-6 py-12 text-center">
              <div className="h-px w-24 mx-auto bg-[#A95F59]/60 mb-7" />
              <h2 className="font-serif text-[32px] sm:text-[42px] font-medium text-[#362620] leading-tight mb-4">
                Grace Crafted for Modern Indian Fashion
              </h2>
              <p className="text-[16.5px] sm:text-[17.5px] leading-relaxed text-[#49362E]">
                {settings.brandIntro || DEFAULT_BRAND_INTRO}
              </p>
              <div className="h-px w-24 mx-auto bg-[#A95F59]/60 mt-7" />
            </section>

            {/* 16. Customer Review Section — Genuine reviews only */}
            <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
              <div className="text-center mb-8">
                <p className="text-[12px] font-semibold tracking-[0.14em] uppercase text-[#A95F59] mb-1">
                  Authentic Reflections
                </p>
                <h2 className="font-serif text-[32px] sm:text-[40px] font-semibold text-[#362620]">
                  Customer Reviews
                </h2>
              </div>
              {reviews.length === 0 ? (
                <div className="max-w-[680px] mx-auto cream-surface border hairline-rose rounded-[24px] p-8 text-center space-y-3">
                  <div className="flex justify-center gap-1 text-[#C98278]">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} size={18} />
                    ))}
                  </div>
                  <p className="font-serif text-[24px] font-semibold text-[#362620]">
                    Genuine Customer Stories Coming Soon
                  </p>
                  <p className="text-[15px] text-[#6A5248]">
                    We publish only authentic, verified reviews submitted by Amulya Clothing shoppers. Visit any product page to share your experience.
                  </p>
                </div>
              ) : (
                <div className="flex gap-5 overflow-x-auto no-scrollbar pb-2 snap-x">
                  {reviews.slice(0, 8).map((rev) => (
                    <article
                      key={rev.id}
                      className="min-w-[290px] max-w-[360px] snap-start cream-surface border border-[#C98278]/35 rounded-[22px] p-6 space-y-2.5 shrink-0"
                    >
                      <div className="flex gap-0.5 text-[#A95F59]" aria-label={`${rev.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star key={idx} size={15} fill={idx < rev.rating ? 'currentColor' : 'none'} />
                        ))}
                      </div>
                      <h3 className="font-serif text-[22px] font-semibold text-[#362620]">{rev.title}</h3>
                      <p className="text-[14.5px] text-[#49362E] leading-relaxed">{rev.comment}</p>
                      <p className="text-[13px] font-medium text-[#A95F59] pt-2">
                        — {rev.customerName}
                        {rev.verifiedPurchase ? ' · Verified Purchase' : ''}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* 4. Spin the Wheel — Luxury Promotional Section */}
            <SpinTheWheelSection userId={user?.uid} onApplyCoupon={handleApplySpinCoupon} />
          </div>
        )}

        {/* SHOP / ALL PRODUCTS VIEW */}
        {view === 'shop' && (
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-36 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b hairline-rose mb-8">
              <div>
                <h1 className="font-serif text-[38px] sm:text-[48px] font-semibold text-[#362620] leading-tight">
                  {searchQuery ? `Search: "${searchQuery}"` : selectedCategory === 'All' ? 'All Products' : selectedCategory}
                </h1>
                <p className="text-[15px] text-[#6A5248] mt-1 tabular-nums">
                  {filteredShopProducts.length} curated pieces available
                </p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort products"
                  className="px-4 py-2.5 rounded-xl bg-[#F5EBDD] border hairline-rose text-[14px] text-[#362620]"
                >
                  <option value="featured">Featured First</option>
                  <option value="newest">New Arrivals</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            {/* Category Filter Controls */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-8">
              {['All', 'Kurtis', 'Anarkali Suits', 'Festive Lehengas', 'Ethnic Wear', 'New Arrivals', 'Best Sellers', 'Trending Collection'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSearchQuery('');
                  }}
                  className={`px-4 py-2 rounded-xl text-[14px] font-medium whitespace-nowrap transition cursor-pointer ${
                    selectedCategory === cat && !searchQuery
                      ? 'gloss-rose text-[#F5EBDD]'
                      : 'bg-[#F5EBDD] border hairline-rose text-[#49362E] hover:border-[#A95F59]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredShopProducts.length === 0 ? (
              <div className="cream-surface border hairline-rose rounded-2xl p-12 text-center">
                <p className="font-serif text-[26px] text-[#362620] mb-2">No matching pieces found</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="gloss-peach px-5 py-2.5 rounded-xl text-[14px] font-semibold text-[#F5EBDD] cursor-pointer mt-2"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7">
                {filteredShopProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlist.includes(product.id)}
                    onToggleWishlist={handleToggleWishlist}
                    onViewProduct={handleViewProduct}
                    onQuickView={setQuickViewProduct}
                    onBuyNow={(prod) => handleBuyNow(prod)}
                    onAddToCart={(prod) => handleAddToCart(prod, undefined, undefined, false)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* PRODUCT DETAIL VIEW */}
        {view === 'product' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            settings={settings}
            relatedProducts={products.filter((p) => p.id !== activeProduct.id)}
            isWishlisted={wishlist.includes(activeProduct.id)}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onBack={() => navigate('shop')}
            onViewProduct={handleViewProduct}
            user={user}
            onRequestSignIn={handleSignIn}
          />
        )}

        {/* WISHLIST VIEW */}
        {view === 'wishlist' && (
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-36 animate-fade-in">
            <h1 className="font-serif text-[40px] font-semibold text-[#362620] mb-2">My Wishlist</h1>
            <p className="text-[15px] text-[#6A5248] mb-8">
              Saved pieces ready to move straight into your shopping cart.
            </p>
            {wishlistProducts.length === 0 ? (
              <div className="cream-surface border hairline-rose rounded-2xl p-12 text-center space-y-4">
                <Heart size={36} className="mx-auto text-[#A95F59]" />
                <p className="font-serif text-[26px] text-[#362620]">Your wishlist is empty</p>
                <button
                  type="button"
                  onClick={() => navigate('shop')}
                  className="gloss-rose px-6 py-3 rounded-xl font-semibold text-[#F5EBDD] cursor-pointer"
                >
                  Explore Collections
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
                {wishlistProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    isWishlisted={true}
                    onToggleWishlist={handleToggleWishlist}
                    onViewProduct={handleViewProduct}
                    onQuickView={setQuickViewProduct}
                    onBuyNow={(prod) => handleBuyNow(prod)}
                    onAddToCart={(prod) => handleAddToCart(prod, undefined, undefined, true)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* CHECKOUT VIEW */}
        {view === 'checkout' && (
          <CheckoutView
            items={cart}
            settings={settings}
            user={user}
            profile={profile}
            initialPromoCode={appliedSpinCoupon}
            onRequestSignIn={handleSignIn}
            onOrderCreated={() => setCart([])}
            onBackToShop={() => navigate('shop')}
          />
        )}

        {/* ACCOUNT VIEW */}
        {view === 'account' && (
          <AccountView
            user={user}
            profile={profile}
            isAdmin={isAdmin}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onProfileUpdated={setProfile}
            onOpenAdmin={() => navigate('admin')}
          />
        )}

        {/* ADMIN DASHBOARD */}
        {view === 'admin' && isAdmin && user && (
          <AdminDashboard
            settings={settings}
            adminUser={{ uid: user.uid, email: user.email }}
            onDataChanged={refreshCatalog}
            onExitAdmin={() => navigate('home')}
          />
        )}

        {/* ABOUT / CONTACT / POLICY PAGES */}
        {['about', 'contact', 'shipping', 'returns', 'privacy', 'terms', 'refund'].includes(view) && (
          <InfoPages view={view} settings={settings} />
        )}
      </main>

      {view !== 'admin' && <Footer settings={settings} onNavigate={navigate} />}

      {/* Fixed 5-item compact glossy peach-rose Floating Bottom Navigation */}
      <FloatingBottomNav
        currentView={view}
        cartCount={cartCount}
        wishlistCount={wishlist.length}
        spinOpen={spinModalOpen}
        onNavigate={(v) => {
          setSpinModalOpen(false);
          navigate(v);
        }}
        onOpenCart={() => {
          setSpinModalOpen(false);
          setCartOpen(true);
        }}
        onOpenSpin={() => setSpinModalOpen(true)}
      />

      {/* Existing Spin the Wheel modal triggered from integrated nav bar item */}
      <SpinTheWheelModal
        open={spinModalOpen}
        onClose={() => setSpinModalOpen(false)}
        userId={user?.uid}
        onApplyCoupon={handleApplySpinCoupon}
      />

      {/* Slide-over Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onProceedCheckout={() => {
          setCartOpen(false);
          navigate('checkout');
        }}
      />

      {/* Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        onViewFullProduct={handleViewProduct}
      />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-28 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl bg-[#32231D] text-[#F5EBDD] text-[14px] font-medium shadow-lg animate-fade-in whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AmulyaApp />
    </ErrorBoundary>
  );
}
