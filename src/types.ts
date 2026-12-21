export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type ProductStatus = 'active' | 'draft' | 'archived';

export interface Product {
  id: string;
  productCode: string;
  name: string;
  slug: string;
  category: string;
  categories?: string[];
  description: string;
  fabric: string;
  price: number;
  discountedPrice?: number;
  discountPercent?: number;
  sizes: string[];
  colors: string[];
  images: string[];
  thumbnailUrl: string;
  videoUrl?: string;
  stockQuantity: number;
  availability: AvailabilityStatus;
  status: ProductStatus;
  featured: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  trending: boolean;
  tags: string[];
  aiGenerated?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl: string;
  order: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface MediaAsset {
  id: string;
  fileName: string;
  url: string;
  mediaType: 'image' | 'video';
  assignedProductId?: string;
  assignedCategoryId?: string;
  altText: string;
  sortOrder: number;
  needsConfirmation: boolean;
  createdAt?: unknown;
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  mediaType: 'video' | 'image';
  mediaUrl: string;
  posterUrl: string;
  ctaLabel: string;
  targetCategory: string;
}

export interface PromoBanner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  targetCategory: string;
  active: boolean;
}

export interface SiteSettings {
  brandName: string;
  logoUrl: string;
  brandIntro?: string;
  address: string;
  verifiedPhone?: string;
  phoneVerified: boolean;
  email?: string;
  whatsapp?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  shippingFee: number;
  freeShippingThreshold: number;
  shippingEstimateText?: string;
  returnPolicyText?: string;
  paymentProvider?: string;
  paymentGatewayConfigured: boolean;
  paymentInstructions?: string;
  announcements: string[];
  heroSlides: HeroSlide[];
  promoBanners: PromoBanner[];
  updatedAt?: unknown;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  savedAddresses: SavedAddress[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  key: string;
  productId: string;
  productCode: string;
  name: string;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  size: string;
  color: string;
  quantity: number;
}

export interface SpinReward {
  id: string;
  label: string;
  shortLabel: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed' | 'free_shipping';
  value: number;
  minOrderAmount: number;
  color: string;
  textColor: string;
  weight: number;
}

export interface SpinClaimRecord {
  reward: SpinReward;
  claimedAt: number;
  used?: boolean;
}

export type OrderStatus =
  | 'awaiting_payment'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'return_requested'
  | 'returned'
  | 'cancelled';

export type PaymentStatus = 'pending_verification' | 'paid' | 'failed' | 'refunded';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  items: {
    productId: string;
    productCode: string;
    name: string;
    price: number;
    size: string;
    color: string;
    quantity: number;
    imageUrl: string;
  }[];
  subtotal: number;
  discountAmount: number;
  discountCode?: string;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: 'PREPAID';
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  orderStatus: OrderStatus;
  trackingNumber?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DiscountCode {
  id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  value: number;
  minOrderAmount: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface Inquiry {
  id: string;
  name: string;
  phone: string;
  email?: string;
  message: string;
  status: 'new' | 'replied' | 'closed';
  createdAt?: unknown;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  requestType: 'return' | 'exchange';
  reason: string;
  notes?: string;
  status: 'requested' | 'approved' | 'rejected' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppView =
  | 'home'
  | 'shop'
  | 'product'
  | 'wishlist'
  | 'checkout'
  | 'account'
  | 'about'
  | 'contact'
  | 'shipping'
  | 'returns'
  | 'privacy'
  | 'terms'
  | 'refund'
  | 'admin';
