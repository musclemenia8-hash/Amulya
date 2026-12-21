import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  buildInitialMediaLibrary,
  DEFAULT_SITE_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  SPIN_DISCOUNT_CODES,
} from '../data/brandCatalog';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Category,
  DiscountCode,
  Inquiry,
  MediaAsset,
  OrderRecord,
  Product,
  ReturnRequest,
  Review,
  SiteSettings,
  UserProfile,
} from '../types';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function sanitizeId(text: string): string {
  const cleaned = text.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return (cleaned || `item-${Date.now()}`).slice(0, 120);
}

export function suggestCategoryFromText(name: string, description: string, tags: string[]): string {
  const hay = `${name} ${description} ${tags.join(' ')}`.toLowerCase();
  if (hay.includes('lehenga') || hay.includes('choli')) return 'Ethnic Wear';
  if (hay.includes('anarkali') || hay.includes('angrakha') || hay.includes('kalidar')) return 'Anarkali Suits';
  if (hay.includes('kurti') || hay.includes('straight suit') || hay.includes('kurta')) return 'Kurtis';
  return 'Ethnic Wear';
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (snap.exists()) {
      const data = snap.data() as Partial<SiteSettings>;
      const rawSlides = Array.isArray(data.heroSlides) && data.heroSlides.length > 0
        ? data.heroSlides
        : DEFAULT_SITE_SETTINGS.heroSlides;
      const hasAnyVideo = rawSlides.some((s) => s.mediaType === 'video' && Boolean(s.mediaUrl));
      const logoUrl = !data.logoUrl || data.logoUrl.includes('IMG-20261219-WA0005_57107b68.jpg')
        ? DEFAULT_SITE_SETTINGS.logoUrl
        : data.logoUrl;
      return {
        ...DEFAULT_SITE_SETTINGS,
        ...data,
        logoUrl,
        announcements: Array.isArray(data.announcements) && data.announcements.length > 0
          ? data.announcements
          : DEFAULT_SITE_SETTINGS.announcements,
        heroSlides: hasAnyVideo ? rawSlides : DEFAULT_SITE_SETTINGS.heroSlides,
        promoBanners: Array.isArray(data.promoBanners)
          ? data.promoBanners
          : DEFAULT_SITE_SETTINGS.promoBanners,
      };
    }
    return DEFAULT_SITE_SETTINGS;
  } catch (err) {
    console.warn('Using bundled default settings:', err);
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const payload = {
    brandName: settings.brandName.slice(0, 120),
    logoUrl: settings.logoUrl.slice(0, 600),
    brandIntro: (settings.brandIntro || '').slice(0, 1000),
    address: settings.address.slice(0, 400),
    verifiedPhone: (settings.verifiedPhone || '').slice(0, 40),
    phoneVerified: Boolean(settings.phoneVerified),
    email: (settings.email || '').slice(0, 160),
    whatsapp: (settings.whatsapp || '').slice(0, 40),
    instagramUrl: (settings.instagramUrl || '').slice(0, 300),
    facebookUrl: (settings.facebookUrl || '').slice(0, 300),
    shippingFee: Math.max(0, Number(settings.shippingFee) || 0),
    freeShippingThreshold: Math.max(0, Number(settings.freeShippingThreshold) || 0),
    shippingEstimateText: (settings.shippingEstimateText || '').slice(0, 400),
    returnPolicyText: (settings.returnPolicyText || '').slice(0, 2500),
    paymentProvider: (settings.paymentProvider || '').slice(0, 80),
    paymentGatewayConfigured: Boolean(settings.paymentGatewayConfigured),
    paymentInstructions: (settings.paymentInstructions || '').slice(0, 800),
    announcements: settings.announcements.slice(0, 12),
    heroSlides: settings.heroSlides.slice(0, 8),
    promoBanners: settings.promoBanners.slice(0, 8),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'settings', 'site'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/site');
  }
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'categories'), limit(50))
      : query(collection(db, 'categories'), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty && !includeInactive) {
      return INITIAL_CATEGORIES;
    }
    return snap.docs
      .map((d) => d.data() as Category)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (err) {
    if (includeInactive) {
      handleFirestoreError(err, OperationType.LIST, 'categories');
    }
    return INITIAL_CATEGORIES;
  }
}

export async function saveCategory(cat: Category): Promise<void> {
  const id = sanitizeId(cat.id || cat.slug || cat.name);
  const payload = {
    id,
    name: cat.name.trim().slice(0, 80),
    slug: slugify(cat.slug || cat.name),
    description: (cat.description || '').trim().slice(0, 400),
    imageUrl: cat.imageUrl.trim().slice(0, 600),
    order: Math.max(0, Number(cat.order) || 0),
    active: Boolean(cat.active),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'categories', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
  }
}

export async function deleteCategoryDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
  }
}

export async function fetchProducts(includeAll = false): Promise<Product[]> {
  try {
    const q = includeAll
      ? query(collection(db, 'products'), limit(100))
      : query(collection(db, 'products'), where('status', '==', 'active'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty && !includeAll) {
      return INITIAL_PRODUCTS;
    }
    const docs = snap.docs.map((d) => d.data() as Product);
    if (!includeAll && docs.length > 0) {
      const initialById = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
      const presentIds = new Set(docs.map((p) => p.id));
      const merged = docs.map((prod) => {
        const def = initialById.get(prod.id);
        const videoUrl = prod.videoUrl || def?.videoUrl;
        // Preserve existing product prices untouched; only fill videoUrl or migrate legacy un-discounted seed prices
        if (def && prod.price > 2600 && !prod.discountedPrice) {
          return {
            ...prod,
            price: def.price,
            discountedPrice: def.discountedPrice,
            videoUrl,
          };
        }
        return videoUrl ? { ...prod, videoUrl } : prod;
      });
      // Append newly bundled catalog additions not yet persisted to Firestore (e.g., AML-012..AML-042)
      for (const defProd of INITIAL_PRODUCTS) {
        if (!presentIds.has(defProd.id)) {
          merged.push(defProd);
        }
      }
      return merged;
    }
    return docs;
  } catch (err) {
    if (includeAll) {
      handleFirestoreError(err, OperationType.LIST, 'products');
    }
    return INITIAL_PRODUCTS;
  }
}

export async function saveProduct(product: Product, isNew: boolean): Promise<void> {
  const id = sanitizeId(product.id || product.productCode || product.name);
  const cleanImages = (product.images || []).filter(Boolean).slice(0, 20);
  const payload: Record<string, unknown> = {
    id,
    productCode: product.productCode.trim().slice(0, 64),
    name: product.name.trim().slice(0, 160),
    slug: slugify(product.slug || product.name),
    category: product.category.trim().slice(0, 80),
    description: product.description.trim().slice(0, 2000),
    fabric: product.fabric.trim().slice(0, 200),
    price: Math.max(0, Number(product.price) || 0),
    sizes: (product.sizes || []).slice(0, 12),
    colors: (product.colors || []).slice(0, 12),
    images: cleanImages,
    thumbnailUrl: (product.thumbnailUrl || cleanImages[0] || '').slice(0, 600),
    stockQuantity: Math.max(0, Math.floor(Number(product.stockQuantity) || 0)),
    availability: product.availability,
    status: product.status,
    featured: Boolean(product.featured),
    newArrival: Boolean(product.newArrival),
    bestSeller: Boolean(product.bestSeller),
    trending: Boolean(product.trending),
    tags: (product.tags || []).slice(0, 15),
    updatedAt: serverTimestamp(),
  };

  if (product.categories && product.categories.length > 0) {
    payload.categories = Array.from(new Set([product.category.trim(), ...product.categories.map((c) => c.trim())]))
      .filter(Boolean)
      .slice(0, 10);
  }
  if (product.discountedPrice !== undefined && product.discountedPrice > 0 && product.discountedPrice < (payload.price as number)) {
    payload.discountedPrice = Number(product.discountedPrice);
    payload.discountPercent = Math.min(
      99,
      Math.max(0, Math.round((((payload.price as number) - Number(product.discountedPrice)) / (payload.price as number)) * 100))
    );
  }
  if (product.videoUrl && product.videoUrl.trim()) {
    payload.videoUrl = product.videoUrl.trim().slice(0, 600);
  }
  if (product.aiGenerated !== undefined) {
    payload.aiGenerated = Boolean(product.aiGenerated);
  }
  if (isNew) {
    payload.createdAt = serverTimestamp();
  }

  try {
    if (isNew) {
      await setDoc(doc(db, 'products', id), payload);
    } else {
      await updateDoc(doc(db, 'products', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `products/${id}`);
  }
}

export async function publishAiCatalogBatch(params: {
  newCategories: Category[];
  existingCategories: Category[];
  productsToCreate: Product[];
  productsToUpdate: Product[];
  mediaRecords: MediaAsset[];
}): Promise<{ categoriesCreated: number; productsCreated: number; productsUpdated: number; mediaSaved: number }> {
  const existingCatKeys = new Set(
    params.existingCategories.flatMap((c) => [c.name.toLowerCase().trim(), slugify(c.slug || c.name)])
  );
  let categoriesCreated = 0;

  for (const cat of params.newCategories) {
    const keyName = cat.name.toLowerCase().trim();
    const keySlug = slugify(cat.slug || cat.name);
    if (!keyName || existingCatKeys.has(keyName) || existingCatKeys.has(keySlug)) continue;
    await saveCategory({
      ...cat,
      id: sanitizeId(keySlug || `cat-${Date.now()}`),
      slug: keySlug,
      active: true,
    });
    existingCatKeys.add(keyName);
    existingCatKeys.add(keySlug);
    categoriesCreated++;
  }

  let productsCreated = 0;
  for (const prod of params.productsToCreate) {
    await saveProduct({ ...prod, aiGenerated: true }, true);
    productsCreated++;
  }

  let productsUpdated = 0;
  for (const prod of params.productsToUpdate) {
    await saveProduct(prod, false);
    productsUpdated++;
  }

  let mediaSaved = 0;
  for (const m of params.mediaRecords) {
    await saveMediaAsset(m, true);
    mediaSaved++;
  }

  return { categoriesCreated, productsCreated, productsUpdated, mediaSaved };
}

export async function deleteProductDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
  }
}

export async function fetchMediaLibrary(): Promise<MediaAsset[]> {
  try {
    const snap = await getDocs(query(collection(db, 'media'), limit(500)));
    return snap.docs
      .map((d) => d.data() as MediaAsset)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'media');
  }
}

export async function saveMediaAsset(asset: MediaAsset, isNew: boolean): Promise<void> {
  const id = sanitizeId(asset.id || `media-${Date.now()}`);
  const payload: Record<string, unknown> = {
    id,
    fileName: asset.fileName.trim().slice(0, 200),
    url: asset.url.trim().slice(0, 600),
    mediaType: asset.mediaType,
    assignedProductId: (asset.assignedProductId || '').slice(0, 128),
    assignedCategoryId: (asset.assignedCategoryId || '').slice(0, 128),
    altText: (asset.altText || asset.fileName).trim().slice(0, 240),
    sortOrder: Math.max(0, Number(asset.sortOrder) || 0),
    needsConfirmation: Boolean(asset.needsConfirmation),
  };
  if (isNew) {
    payload.createdAt = serverTimestamp();
  }
  try {
    if (isNew) {
      await setDoc(doc(db, 'media', id), payload);
    } else {
      await updateDoc(doc(db, 'media', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `media/${id}`);
  }
}

export async function deleteMediaDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'media', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `media/${id}`);
  }
}

export async function seedInitialCatalogToFirestore(): Promise<{ products: number; categories: number; media: number }> {
  try {
    const batch1 = writeBatch(db);
    batch1.set(doc(db, 'settings', 'site'), {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    for (const cat of INITIAL_CATEGORIES) {
      batch1.set(doc(db, 'categories', cat.id), {
        ...cat,
        updatedAt: serverTimestamp(),
      });
    }
    for (const p of INITIAL_PRODUCTS) {
      batch1.set(doc(db, 'products', p.id), {
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();

    const mediaItems = buildInitialMediaLibrary();
    const batch2 = writeBatch(db);
    for (const m of mediaItems) {
      batch2.set(doc(db, 'media', m.id), {
        ...m,
        createdAt: serverTimestamp(),
      });
    }
    await batch2.commit();

    return {
      products: INITIAL_PRODUCTS.length,
      categories: INITIAL_CATEGORIES.length,
      media: mediaItems.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed');
  }
}

export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid: user.uid,
      name: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 120),
      email: (user.email || '').slice(0, 160),
      phone: '',
      photoURL: (user.photoURL || '').slice(0, 600),
      savedAddresses: [],
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfileData(
  uid: string,
  updates: Pick<UserProfile, 'name' | 'phone' | 'savedAddresses'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: updates.name.trim().slice(0, 120),
      phone: (updates.phone || '').trim().slice(0, 30),
      savedAddresses: updates.savedAddresses.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchAllCustomers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchUserWishlist(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'wishlist'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/wishlist`);
  }
}

export async function toggleWishlistInFirestore(uid: string, productId: string, add: boolean): Promise<void> {
  const ref = doc(db, 'users', uid, 'wishlist', sanitizeId(productId));
  try {
    if (add) {
      await setDoc(ref, { productId: sanitizeId(productId), addedAt: serverTimestamp() });
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    handleFirestoreError(err, add ? OperationType.CREATE : OperationType.DELETE, ref.path);
  }
}

export async function createPrepaidOrder(order: Omit<OrderRecord, 'id'>): Promise<OrderRecord> {
  const orderId = sanitizeId(`ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  const payload: Record<string, unknown> = {
    orderNumber: order.orderNumber.slice(0, 60),
    userId: order.userId,
    customerName: order.customerName.trim().slice(0, 120),
    phone: order.phone.trim().slice(0, 30),
    address: order.address.trim().slice(0, 500),
    city: order.city.trim().slice(0, 100),
    state: order.state.trim().slice(0, 100),
    pinCode: order.pinCode.trim().slice(0, 12),
    items: order.items.slice(0, 30),
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    shippingFee: Number(order.shippingFee),
    totalAmount: Number(order.totalAmount),
    paymentMethod: 'PREPAID',
    paymentStatus: 'pending_verification',
    orderStatus: 'awaiting_payment',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (order.email) payload.email = order.email.trim().slice(0, 160);
  if (order.discountCode) payload.discountCode = order.discountCode.trim().slice(0, 40);
  if (order.notes) payload.notes = order.notes.trim().slice(0, 500);
  if (order.paymentReference) payload.paymentReference = order.paymentReference.trim().slice(0, 120);

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return { ...order, id: orderId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function submitPaymentReference(orderId: string, refText: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentReference: refText.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function fetchUserOrders(uid: string): Promise<OrderRecord[]> {
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<OrderRecord, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrders(): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<OrderRecord, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: Partial<Pick<OrderRecord, 'orderStatus' | 'paymentStatus' | 'trackingNumber' | 'paymentReference'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function fetchApprovedReviews(productId?: string): Promise<Review[]> {
  try {
    const constraints = [where('status', '==', 'approved'), limit(60)];
    const q = productId
      ? query(collection(db, 'reviews'), where('status', '==', 'approved'), where('productId', '==', productId), limit(40))
      : query(collection(db, 'reviews'), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<Review, 'id'>), id: d.id }));
  } catch {
    return [];
  }
}

export async function fetchAllReviewsAdmin(): Promise<Review[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), limit(100)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<Review, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function createReview(
  review: Omit<Review, 'id' | 'createdAt' | 'updatedAt'>,
  isAdmin = false
): Promise<void> {
  const id = sanitizeId(`rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  try {
    await setDoc(doc(db, 'reviews', id), {
      productId: sanitizeId(review.productId),
      userId: review.userId,
      customerName: review.customerName.trim().slice(0, 120),
      rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
      title: review.title.trim().slice(0, 140),
      comment: review.comment.trim().slice(0, 1200),
      verifiedPurchase: isAdmin ? Boolean(review.verifiedPurchase) : false,
      status: isAdmin ? review.status : 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function updateReviewStatus(id: string, status: 'pending' | 'approved' | 'rejected'): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${id}`);
  }
}

export async function deleteReviewDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reviews/${id}`);
  }
}

export async function fetchActiveDiscounts(): Promise<DiscountCode[]> {
  try {
    const snap = await getDocs(query(collection(db, 'discounts'), where('active', '==', true), limit(25)));
    const dbDiscounts = snap.docs.map((d) => ({ ...(d.data() as Omit<DiscountCode, 'id'>), id: d.id }));
    const existingCodes = new Set(dbDiscounts.map((d) => d.code.toUpperCase()));
    const merged = [...dbDiscounts];
    for (const spinCode of SPIN_DISCOUNT_CODES) {
      if (!existingCodes.has(spinCode.code.toUpperCase())) {
        merged.push(spinCode);
      }
    }
    return merged;
  } catch {
    return SPIN_DISCOUNT_CODES;
  }
}

export async function fetchAllDiscountsAdmin(): Promise<DiscountCode[]> {
  try {
    const snap = await getDocs(query(collection(db, 'discounts'), limit(50)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<DiscountCode, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'discounts');
  }
}

export async function saveDiscount(discount: DiscountCode): Promise<void> {
  const code = discount.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const id = sanitizeId(discount.id || code);
  try {
    await setDoc(doc(db, 'discounts', id), {
      code,
      description: discount.description.trim().slice(0, 240),
      discountType: discount.discountType,
      value: Math.max(0, Number(discount.value) || 0),
      minOrderAmount: Math.max(0, Number(discount.minOrderAmount) || 0),
      active: Boolean(discount.active),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `discounts/${id}`);
  }
}

export async function deleteDiscountDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'discounts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `discounts/${id}`);
  }
}

export async function submitContactInquiry(data: {
  name: string;
  phone: string;
  email?: string;
  message: string;
}): Promise<void> {
  const id = sanitizeId(`inq-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  const payload: Record<string, unknown> = {
    name: data.name.trim().slice(0, 120),
    phone: data.phone.trim().slice(0, 30),
    message: data.message.trim().slice(0, 1500),
    status: 'new',
    createdAt: serverTimestamp(),
  };
  if (data.email && data.email.trim()) {
    payload.email = data.email.trim().slice(0, 160);
  }
  try {
    await setDoc(doc(db, 'inquiries', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `inquiries/${id}`);
  }
}

export async function fetchAllInquiries(): Promise<Inquiry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(60)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<Inquiry, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'inquiries');
  }
}

export async function updateInquiryStatus(id: string, status: 'new' | 'replied' | 'closed'): Promise<void> {
  try {
    await updateDoc(doc(db, 'inquiries', id), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inquiries/${id}`);
  }
}

export async function createReturnRequest(req: Omit<ReturnRequest, 'id' | 'status' | 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(`ret-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  const payload: Record<string, unknown> = {
    orderId: sanitizeId(req.orderId),
    orderNumber: req.orderNumber.slice(0, 60),
    userId: req.userId,
    requestType: req.requestType,
    reason: req.reason.trim().slice(0, 200),
    status: 'requested',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (req.notes) payload.notes = req.notes.trim().slice(0, 800);
  try {
    await setDoc(doc(db, 'returns', id), payload);
    await updateDoc(doc(db, 'orders', req.orderId), {
      orderStatus: 'return_requested',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `returns/${id}`);
  }
}

export async function fetchAllReturnsAdmin(): Promise<ReturnRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'returns'), limit(80)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<ReturnRequest, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'returns');
  }
}

export async function updateReturnStatus(id: string, status: ReturnRequest['status']): Promise<void> {
  try {
    await updateDoc(doc(db, 'returns', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `returns/${id}`);
  }
}
