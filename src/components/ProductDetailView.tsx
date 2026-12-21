import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  Minus,
  Play,
  Plus,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { formatINR, getDiscountPercent, getEffectivePrice } from '../data/brandCatalog';
import { createReview, fetchApprovedReviews } from '../lib/storeService';
import { Product, Review, SiteSettings } from '../types';
import { SafeImage } from './SafeImage';

interface ProductDetailViewProps {
  product: Product;
  settings: SiteSettings;
  relatedProducts: Product[];
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, size: string, color: string, openDrawer?: boolean, quantity?: number) => void;
  onBuyNow: (product: Product, size: string, color: string, quantity?: number) => void;
  onBack: () => void;
  onViewProduct: (product: Product) => void;
  user: { uid: string; displayName: string | null; email: string | null } | null;
  onRequestSignIn: () => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  settings,
  relatedProducts,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onBack,
  onViewProduct,
  user,
  onRequestSignIn,
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'M');
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || '');
  const [quantity, setQuantity] = useState(1);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');

  const images = product.images.length > 0 ? product.images : [product.thumbnailUrl];
  const effectivePrice = getEffectivePrice(product);
  const hasDiscount = Boolean(
    product.discountedPrice && product.discountedPrice > 0 && product.discountedPrice < product.price
  );
  const discountPct = hasDiscount ? getDiscountPercent(product.price, effectivePrice) : 0;

  useEffect(() => {
    setSelectedImageIdx(0);
    setShowVideo(false);
    setSelectedSize(product.sizes[0] || 'M');
    setSelectedColor(product.colors[0] || '');
    setQuantity(1);
    setReviewNotice('');
    let active = true;
    fetchApprovedReviews(product.id).then((list) => {
      if (active) setReviews(list);
    });
    return () => {
      active = false;
    };
  }, [product.id, product.sizes, product.colors]);

  // Inject dynamic Schema.org Product structured data for SEO
  useEffect(() => {
    const scriptId = 'amulya-product-jsonld';
    const existing = document.getElementById(scriptId);
    if (existing) existing.remove();
    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.productCode,
      description: product.description,
      image: images,
      brand: { '@type': 'Brand', name: settings.brandName || 'Amulya Clothing' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: effectivePrice,
        availability:
          product.availability === 'out_of_stock'
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
      },
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [product, images, effectivePrice, settings.brandName]);

  const handleTouchEnd = (endX: number) => {
    if (touchStartX === null) return;
    const diff = endX - touchStartX;
    if (Math.abs(diff) > 45) {
      setShowVideo(false);
      if (diff < 0) setSelectedImageIdx((prev) => (prev + 1) % images.length);
      else setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);
    }
    setTouchStartX(null);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (!reviewTitle.trim() || !reviewComment.trim()) return;
    setReviewSubmitting(true);
    setReviewNotice('');
    try {
      await createReview({
        productId: product.id,
        userId: user.uid,
        customerName: user.displayName || user.email?.split('@')[0] || 'Customer',
        rating: reviewRating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
        verifiedPurchase: false,
        status: 'pending',
      });
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      setReviewNotice('Thank you. Your review has been submitted for verification before publishing.');
    } catch {
      setReviewNotice('We could not submit your review right now. Please try again.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const availabilityLabel =
    product.availability === 'out_of_stock'
      ? 'Currently Out of Stock'
      : product.availability === 'low_stock'
      ? `Limited Stock (${product.stockQuantity} left)`
      : 'In Stock';

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-28 animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-[15px] font-medium text-[#5D433B] hover:text-[#34231E] mb-6 cursor-pointer"
      >
        <ArrowLeft size={18} />
        Back to Collection
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Portrait Gallery */}
        <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4 lg:sticky lg:top-32">
          {/* Thumbnails */}
          <div className="flex sm:flex-col gap-3 overflow-x-auto sm:overflow-y-auto sm:max-h-[680px] no-scrollbar shrink-0">
            {images.map((img, idx) => (
              <button
                key={`${product.id}-thumb-${idx}`}
                type="button"
                onClick={() => {
                  setShowVideo(false);
                  setSelectedImageIdx(idx);
                }}
                className={`relative w-16 sm:w-20 aspect-[3/4] rounded-xl overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                  !showVideo && selectedImageIdx === idx
                    ? 'border-[#B8807D] opacity-100'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
                aria-label={`View image ${idx + 1}`}
              >
                <SafeImage
                  src={img}
                  alt={`${product.name} thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover object-top"
                />
              </button>
            ))}
            {product.videoUrl && (
              <button
                type="button"
                onClick={() => setShowVideo(true)}
                className={`relative w-16 sm:w-20 aspect-[3/4] rounded-xl overflow-hidden shrink-0 border-2 bg-[#34231E] text-[#FBF5EC] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  showVideo ? 'border-[#B8807D]' : 'border-transparent opacity-85 hover:opacity-100'
                }`}
                aria-label="Play product video"
              >
                <Play size={18} />
                <span className="text-[11px] font-medium">Video</span>
              </button>
            )}
          </div>

          {/* Main stage */}
          <div
            className="relative flex-1 aspect-[3/4] max-h-[760px] rounded-2xl overflow-hidden bg-[#E5D7C2] border hairline-rose"
            onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
            onTouchEnd={(e) => handleTouchEnd(e.changedTouches[0].clientX)}
          >
            {showVideo && product.videoUrl ? (
              <video
                src={product.videoUrl}
                poster={images[0]}
                controls
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-[#2A1C18]"
              />
            ) : (
              <>
                <SafeImage
                  src={images[selectedImageIdx] || images[0]}
                  alt={`${product.name} photo ${selectedImageIdx + 1}`}
                  loading="eager"
                  className="w-full h-full object-cover object-top"
                />
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(true)}
                  aria-label="Open fullscreen image"
                  className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#FBF5EC]/85 backdrop-blur-sm text-[#3B2823] flex items-center justify-center hover:bg-[#EBC9C5] transition cursor-pointer"
                >
                  <Maximize2 size={18} />
                </button>
              </>
            )}

            {images.length > 1 && !showVideo && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length)}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FBF5EC]/80 backdrop-blur-sm text-[#3B2823] flex items-center justify-center hover:bg-[#EBC9C5] transition cursor-pointer"
                >
                  <ChevronLeft size={19} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedImageIdx((prev) => (prev + 1) % images.length)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FBF5EC]/80 backdrop-blur-sm text-[#3B2823] flex items-center justify-center hover:bg-[#EBC9C5] transition cursor-pointer"
                >
                  <ChevronRight size={19} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-32">
          <div>
            <p className="text-[14px] text-[#6C534A] mb-2">
              {product.category}
              <span aria-hidden="true"> · </span>
              Code {product.productCode}
            </p>
            <h1 className="font-serif text-[36px] sm:text-[44px] leading-[1.1] font-semibold text-[#34231E] mb-4">
              {product.name}
            </h1>
            <div className="space-y-1 mb-2 tabular-nums">
              {hasDiscount && (
                <p className="text-[14px] text-[#7D6359]">
                  MRP: <span className="line-through">{formatINR(product.price)}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[32px] font-bold text-[#362620] leading-none">
                  {formatINR(effectivePrice)}
                </span>
                {discountPct > 0 && (
                  <span className="px-3 py-1 rounded-full gloss-rose text-[#F5EBDD] text-[12px] font-semibold tracking-[0.05em]">
                    {discountPct}% OFF
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-[#6A5248]">Inclusive of all taxes · Prepaid Only</p>
            </div>
            <p className="text-[14px] font-medium text-[#6A5248]">{availabilityLabel}</p>
          </div>

          <p className="text-[16px] leading-relaxed text-[#49352F] border-t hairline-rose pt-5 whitespace-pre-line">
            {product.description}
          </p>

          <div className="text-[15px] text-[#49352F]">
            <span className="font-semibold text-[#34231E]">Fabric &amp; Craft: </span>
            {product.fabric}
          </div>

          {/* Colour Selection */}
          {product.colors.length > 0 && (
            <div>
              <p className="text-[14px] font-semibold text-[#34231E] mb-2.5">
                Colour: <span className="font-normal text-[#5D433B]">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {product.colors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`px-4 py-2 rounded-xl text-[14px] font-medium border transition cursor-pointer ${
                      selectedColor === color
                        ? 'gloss-peach border-[#B8807D] text-[#34231E]'
                        : 'bg-[#F2E8D8] hairline-rose text-[#5D433B] hover:border-[#B8807D]'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selection */}
          {product.sizes.length > 0 && (
            <div>
              <p className="text-[14px] font-semibold text-[#34231E] mb-2.5">Select Size</p>
              <div className="flex flex-wrap gap-2.5">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[52px] h-11 px-3 rounded-xl text-[15px] font-medium border transition cursor-pointer ${
                      selectedSize === size
                        ? 'bg-[#49352F] border-[#49352F] text-[#FBF5EC]'
                        : 'bg-[#F2E8D8] hairline-rose text-[#3B2823] hover:border-[#B8807D]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity Selector */}
          <div>
            <p className="text-[14px] font-semibold text-[#362620] mb-2">Quantity</p>
            <div className="inline-flex items-center border hairline-rose rounded-xl bg-[#F5EBDD]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-10 h-10 flex items-center justify-center text-[#49362E] cursor-pointer"
              >
                <Minus size={16} />
              </button>
              <span className="w-10 text-center text-[15px] font-semibold tabular-nums text-[#362620]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stockQuantity || 10), q + 1))}
                aria-label="Increase quantity"
                className="w-10 h-10 flex items-center justify-center text-[#49362E] cursor-pointer"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 space-y-3">
            <button
              type="button"
              disabled={product.availability === 'out_of_stock'}
              onClick={() => onBuyNow(product, selectedSize, selectedColor, quantity)}
              className="w-full py-4 px-6 rounded-xl bg-[#49362E] text-[#F5EBDD] text-[16px] font-semibold tracking-[0.04em] hover:bg-[#32231D] disabled:opacity-50 transition cursor-pointer"
            >
              BUY NOW — Prepaid Checkout
            </button>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={product.availability === 'out_of_stock'}
                onClick={() => onAddToCart(product, selectedSize, selectedColor, true, quantity)}
                className="flex-1 gloss-peach py-4 px-6 rounded-xl text-[16px] font-semibold tracking-[0.03em] text-[#F5EBDD] hover:brightness-105 disabled:opacity-50 transition cursor-pointer"
              >
                {product.availability === 'out_of_stock' ? 'Out of Stock' : 'ADD TO CART'}
              </button>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`w-14 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                  isWishlisted
                    ? 'bg-[#A95F59] border-[#A95F59] text-[#F5EBDD]'
                    : 'bg-[#F5EBDD] hairline-rose text-[#49362E] hover:bg-[#C98278]/25'
                }`}
              >
                <Heart size={20} fill={isWishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          {/* Honest Policy Notes */}
          <div className="border-t hairline-rose pt-5 space-y-3 text-[14px] text-[#5D433B]">
            <div className="flex items-start gap-3">
              <Truck size={18} className="shrink-0 mt-0.5 text-[#8E5955]" />
              <p>All India Delivery Available. Prepaid Orders Only – COD Not Available.</p>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck size={18} className="shrink-0 mt-0.5 text-[#8E5955]" />
              <p>14 Days Return &amp; Exchange Policy from delivery date.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Genuine Customer Reviews */}
      <section className="mt-16 sm:mt-20 pt-10 border-t hairline-rose">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7">
            <h2 className="font-serif text-[32px] font-semibold text-[#34231E] mb-2">
              Customer Reviews
            </h2>
            <p className="text-[15px] text-[#6C534A] mb-6">
              Only genuine reviews submitted by verified visitors or approved by Amulya Clothing appear here.
            </p>
            {reviews.length === 0 ? (
              <div className="cream-surface border hairline-rose rounded-2xl p-6 text-[#6C534A]">
                No approved reviews for this piece yet. Be the first customer to share your experience.
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <article key={rev.id} className="cream-surface border hairline-rose rounded-2xl p-5">
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <span className="font-semibold text-[#34231E]">{rev.customerName}</span>
                      <div className="flex items-center gap-0.5 text-[#9C655D]" aria-label={`${rev.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={15} fill={i < rev.rating ? 'currentColor' : 'none'} />
                        ))}
                      </div>
                    </div>
                    <h3 className="font-serif text-[21px] font-semibold text-[#34231E] mb-1">
                      {rev.title}
                    </h3>
                    <p className="text-[15px] text-[#49352F]">{rev.comment}</p>
                    {rev.verifiedPurchase && (
                      <p className="text-[13px] text-[#7D4F4B] mt-2 font-medium">Verified Purchase</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <form onSubmit={handleReviewSubmit} className="cream-surface border hairline-rose rounded-2xl p-6 space-y-4">
              <h3 className="font-serif text-[26px] font-semibold text-[#34231E]">Write a Review</h3>
              <div>
                <label className="block text-[14px] font-medium text-[#49352F] mb-1.5">Rating</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1.5 text-[#9C655D] cursor-pointer"
                    >
                      <Star size={22} fill={star <= reviewRating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[14px] font-medium text-[#49352F] mb-1.5">Headline</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Share a brief summary"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px] text-[#34231E]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-medium text-[#49352F] mb-1.5">Your Review</label>
                <textarea
                  required
                  rows={3}
                  maxLength={1200}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="How did the fabric, fit, and finish feel?"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px] text-[#34231E]"
                />
              </div>
              {reviewNotice && (
                <p className="text-[14px] text-[#5D3C36] font-medium">{reviewNotice}</p>
              )}
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="w-full gloss-rose py-3 rounded-xl text-[15px] font-semibold text-[#34231E] cursor-pointer disabled:opacity-60"
              >
                {user ? (reviewSubmitting ? 'Submitting...' : 'Submit Review') : 'Sign In to Write a Review'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 pt-10 border-t hairline-rose">
          <h2 className="font-serif text-[32px] font-semibold text-[#34231E] mb-6">
            You May Also Adore
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.slice(0, 4).map((rp) => (
              <button
                key={rp.id}
                type="button"
                onClick={() => onViewProduct(rp)}
                className="text-left group cursor-pointer"
              >
                <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#E5D7C2] mb-3 border hairline-rose">
                  <SafeImage
                    src={rp.thumbnailUrl}
                    alt={rp.name}
                    className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <p className="font-serif text-[20px] font-semibold text-[#34231E] leading-tight">{rp.name}</p>
                <p className="text-[15px] text-[#6C534A] tabular-nums mt-0.5">{formatINR(getEffectivePrice(rp))}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox */}
      {fullscreenOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1411]/95 flex items-center justify-center p-4"
          onClick={() => setFullscreenOpen(false)}
        >
          <button
            type="button"
            onClick={() => setFullscreenOpen(false)}
            aria-label="Close fullscreen view"
            className="absolute top-5 right-5 w-11 h-11 rounded-full bg-[#FBF5EC]/15 text-[#FBF5EC] flex items-center justify-center cursor-pointer"
          >
            <X size={22} />
          </button>
          <img
            src={images[selectedImageIdx]}
            alt={product.name}
            className="max-h-[92vh] max-w-[92vw] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, size: string, color: string, openDrawer?: boolean) => void;
  onViewFullProduct: (product: Product) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  onClose,
  onAddToCart,
  onViewFullProduct,
}) => {
  const [size, setSize] = useState('M');

  useEffect(() => {
    if (product) setSize(product.sizes[0] || 'M');
  }, [product]);

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2E1E19]/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] bg-[#EFE4D3] border hairline-rose rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 animate-fade-in max-h-[90vh] overflow-y-auto"
      >
        <div className="aspect-[3/4] md:aspect-auto bg-[#E5D7C2] relative">
          <SafeImage
            src={product.thumbnailUrl}
            alt={product.name}
            loading="eager"
            className="w-full h-full object-cover object-top"
          />
        </div>
        <div className="p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] text-[#6C534A]">
                {product.category} · {product.productCode}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick view"
                className="p-1.5 rounded-lg text-[#49352F] hover:bg-[#EBC9C5]/60 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <h2 className="font-serif text-[30px] font-semibold text-[#34231E] leading-tight mt-1 mb-2">
              {product.name}
            </h2>
            <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums mb-4">
              <span className="text-[24px] font-bold text-[#362620]">
                {formatINR(getEffectivePrice(product))}
              </span>
              {product.discountedPrice && product.discountedPrice < product.price && (
                <>
                  <span className="text-[15px] text-[#7D6359] line-through">
                    MRP {formatINR(product.price)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full gloss-rose text-[#F5EBDD] text-[11px] font-semibold">
                    {getDiscountPercent(product.price, getEffectivePrice(product))}% OFF
                  </span>
                </>
              )}
            </div>
            <p className="text-[15px] text-[#49352F] leading-relaxed mb-4 line-clamp-4">
              {product.description}
            </p>
            <div className="mb-4">
              <p className="text-[13px] font-semibold text-[#34231E] mb-2">Size</p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`min-w-[44px] h-10 px-2.5 rounded-lg text-[14px] font-medium border cursor-pointer ${
                      size === s
                        ? 'bg-[#49352F] border-[#49352F] text-[#FBF5EC]'
                        : 'bg-[#FAF4EC] hairline-rose text-[#3B2823]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onAddToCart(product, size, product.colors[0] || '', true);
                onClose();
              }}
              className="w-full gloss-rose py-3.5 rounded-xl text-[15px] font-semibold text-[#34231E] cursor-pointer"
            >
              Add to Cart
            </button>
            <button
              type="button"
              onClick={() => {
                onViewFullProduct(product);
                onClose();
              }}
              className="w-full py-3 rounded-xl border hairline-rose text-[14px] font-medium text-[#3B2823] hover:bg-[#EBC9C5]/40 cursor-pointer"
            >
              View Full Product Page
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
