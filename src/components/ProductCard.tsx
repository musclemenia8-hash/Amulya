import React from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { formatINR, getDiscountPercent, getEffectivePrice } from '../data/brandCatalog';
import { Product } from '../types';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onViewProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  onToggleWishlist,
  onViewProduct,
  onQuickView,
  onBuyNow,
  onAddToCart,
}) => {
  const effectivePrice = getEffectivePrice(product);
  const hasDiscount = Boolean(
    product.discountedPrice && product.discountedPrice > 0 && product.discountedPrice < product.price
  );
  const discountPct = hasDiscount ? getDiscountPercent(product.price, effectivePrice) : 0;
  const secondaryImage = product.images[1];

  return (
    <article className="group flex flex-col bg-[#F5EBDD]/95 border hairline-rose rounded-[20px] overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-0.5">
      {/* 3:4 Portrait Container matching original uploaded photography */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#DECAB0]">
        <button
          type="button"
          onClick={() => onViewProduct(product)}
          className="block w-full h-full cursor-pointer text-left"
          aria-label={`View ${product.name}`}
        >
          <SafeImage
            src={product.thumbnailUrl || product.images[0]}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover object-top transition-opacity duration-500 group-hover:opacity-0"
          />
          {secondaryImage && (
            <SafeImage
              src={secondaryImage}
              alt={`${product.name} alternate view`}
              fallbackLabel={product.name}
              className="absolute inset-0 w-full h-full object-cover object-top opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}
        </button>

        {/* Top-left refined discount badge */}
        {discountPct > 0 && (
          <span className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full gloss-rose text-[#F5EBDD] text-[10.5px] sm:text-[11px] font-semibold tracking-[0.04em] shadow-xs">
            {discountPct}% OFF
          </span>
        )}

        {/* Top-right wishlist button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center backdrop-blur-md transition cursor-pointer shadow-xs ${
            isWishlisted
              ? 'bg-[#A95F59] text-[#F5EBDD]'
              : 'bg-[#F5EBDD]/88 text-[#49362E] hover:bg-[#C98278] hover:text-[#F5EBDD]'
          }`}
        >
          <Heart size={16} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>

        {/* Quick View subtle bottom bar on desktop hover */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickView(product);
          }}
          className="hidden sm:flex absolute left-3 right-3 bottom-3 py-2 px-3 rounded-xl bg-[#F5EBDD]/94 backdrop-blur-md text-[#362620] text-[13px] font-medium items-center justify-center gap-1.5 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 cursor-pointer hover:bg-[#E8D9C5]"
        >
          <Eye size={15} />
          Quick View
        </button>
      </div>

      {/* Product Info + Luxury Pricing + Mandatory BUY NOW & ADD TO CART Buttons */}
      <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-2.5">
        <div>
          <p className="text-[11px] sm:text-[12px] text-[#6A5248] mb-0.5 truncate">
            {product.category} · {product.productCode}
          </p>
          <h3 className="font-serif text-[17px] sm:text-[20px] font-semibold leading-snug text-[#362620] line-clamp-2 min-h-[2.4em]">
            <button
              type="button"
              onClick={() => onViewProduct(product)}
              className="text-left hover:text-[#A95F59] transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          {/* Luxury MRP + Selling Price + % OFF */}
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
            <span className="text-[16px] sm:text-[19px] font-bold text-[#362620]">
              {formatINR(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-[12px] sm:text-[13.5px] text-[#7D6359] line-through">
                MRP {formatINR(product.price)}
              </span>
            )}
            {discountPct > 0 && (
              <span className="text-[10.5px] sm:text-[11.5px] font-semibold text-[#A95F59]">
                {discountPct}% OFF
              </span>
            )}
          </div>
        </div>

        {/* Two clearly visible action buttons on every product card */}
        <div className="pt-2 border-t hairline-rose grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={product.availability === 'out_of_stock'}
            onClick={(e) => {
              e.stopPropagation();
              onBuyNow(product);
            }}
            className="w-full py-2 sm:py-2.5 px-2.5 rounded-xl bg-[#49362E] text-[#F5EBDD] text-[12px] sm:text-[12.5px] font-semibold tracking-[0.04em] hover:bg-[#32231D] disabled:opacity-50 transition cursor-pointer whitespace-nowrap"
          >
            BUY NOW
          </button>
          <button
            type="button"
            disabled={product.availability === 'out_of_stock'}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(product);
            }}
            className="w-full py-2 sm:py-2.5 px-2.5 rounded-xl gloss-peach text-[#F5EBDD] text-[12px] sm:text-[12.5px] font-semibold tracking-[0.03em] hover:brightness-105 disabled:opacity-50 transition cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1"
          >
            <ShoppingBag size={13} className="shrink-0" />
            <span>ADD TO CART</span>
          </button>
        </div>
      </div>
    </article>
  );
};
