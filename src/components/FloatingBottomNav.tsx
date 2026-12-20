import React from 'react';
import { Grid2x2, Heart, Home, ShoppingBag } from 'lucide-react';
import { AppView } from '../types';

interface FloatingBottomNavProps {
  currentView: AppView;
  cartCount: number;
  wishlistCount: number;
  spinOpen: boolean;
  onNavigate: (view: AppView) => void;
  onOpenCart: () => void;
  onOpenSpin: () => void;
}

const WheelIcon: React.FC<{ size?: number }> = ({ size = 17 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.2" />
    <line x1="12" y1="3" x2="12" y2="9.8" />
    <line x1="12" y1="14.2" x2="12" y2="21" />
    <line x1="3" y1="12" x2="9.8" y2="12" />
    <line x1="14.2" y1="12" x2="21" y2="12" />
    <line x1="5.6" y1="5.6" x2="10.4" y2="10.4" />
    <line x1="13.6" y1="13.6" x2="18.4" y2="18.4" />
  </svg>
);

/**
 * Compact, thinner 5-item glossy peach-rose floating navigation bar
 * with balanced side margins and responsive clearance above bottom deployment badges.
 * Items: Home | Products | Cart | Wishlist | Spin
 */
export const FloatingBottomNav: React.FC<FloatingBottomNavProps> = ({
  currentView,
  cartCount,
  wishlistCount,
  spinOpen,
  onNavigate,
  onOpenCart,
  onOpenSpin,
}) => {
  return (
    <nav
      aria-label="Quick navigation"
      className="fixed left-1/2 -translate-x-1/2 z-40 w-[calc(100%-36px)] max-w-[430px]"
      style={{ bottom: 'max(50px, calc(env(safe-area-inset-bottom, 0px) + 46px))' }}
    >
      <div className="gloss-nav rounded-[22px] px-1.5 py-1.5 grid grid-cols-5 gap-0.5 border border-[#F5EBDD]/40">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-[16px] transition-colors cursor-pointer min-h-[46px] ${
            currentView === 'home' && !spinOpen
              ? 'bg-[#F5EBDD]/24 text-[#FFFBF6]'
              : 'text-[#F5EBDD]/90 hover:bg-[#F5EBDD]/14'
          }`}
        >
          <Home size={17} />
          <span className="text-[10px] sm:text-[11px] font-medium mt-1 leading-none whitespace-nowrap tracking-tight">
            Home
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('shop')}
          aria-label="All Products"
          className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-[16px] transition-colors cursor-pointer min-h-[46px] ${
            (currentView === 'shop' || currentView === 'product') && !spinOpen
              ? 'bg-[#F5EBDD]/24 text-[#FFFBF6]'
              : 'text-[#F5EBDD]/90 hover:bg-[#F5EBDD]/14'
          }`}
        >
          <Grid2x2 size={17} />
          <span className="text-[10px] sm:text-[11px] font-medium mt-1 leading-none whitespace-nowrap tracking-tight">
            Products
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          aria-label={`Shopping cart (${cartCount})`}
          className="relative flex flex-col items-center justify-center py-1.5 px-0.5 rounded-[16px] text-[#F5EBDD]/90 hover:bg-[#F5EBDD]/14 transition-colors cursor-pointer min-h-[46px]"
        >
          <div className="relative">
            <ShoppingBag size={17} />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#49362E] text-[#F5EBDD] text-[9.5px] font-semibold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </div>
          <span className="text-[10px] sm:text-[11px] font-medium mt-1 leading-none whitespace-nowrap tracking-tight">
            Cart
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wishlist')}
          aria-label={`Wishlist (${wishlistCount})`}
          className={`relative flex flex-col items-center justify-center py-1.5 px-0.5 rounded-[16px] transition-colors cursor-pointer min-h-[46px] ${
            currentView === 'wishlist' && !spinOpen
              ? 'bg-[#F5EBDD]/24 text-[#FFFBF6]'
              : 'text-[#F5EBDD]/90 hover:bg-[#F5EBDD]/14'
          }`}
        >
          <div className="relative">
            <Heart size={17} />
            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#F5EBDD] text-[#49362E] text-[9.5px] font-semibold flex items-center justify-center tabular-nums">
                {wishlistCount}
              </span>
            )}
          </div>
          <span className="text-[10px] sm:text-[11px] font-medium mt-1 leading-none whitespace-nowrap tracking-tight">
            Wishlist
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSpin}
          aria-label="Spin the Wheel rewards"
          className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-[16px] transition-colors cursor-pointer min-h-[46px] ${
            spinOpen
              ? 'bg-[#F5EBDD]/26 text-[#FFFBF6]'
              : 'text-[#F5EBDD]/95 hover:bg-[#F5EBDD]/14'
          }`}
        >
          <WheelIcon size={17} />
          <span className="text-[10px] sm:text-[11px] font-medium mt-1 leading-none whitespace-nowrap tracking-tight">
            Spin
          </span>
        </button>
      </div>
    </nav>
  );
};
