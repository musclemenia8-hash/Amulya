import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { AppView, SiteSettings } from '../types';
import { BRAND_LOGO_URL } from '../data/brandCatalog';
import { SafeImage } from './SafeImage';

interface HeaderProps {
  settings: SiteSettings;
  currentView: AppView;
  onNavigate: (view: AppView, category?: string) => void;
  cartCount: number;
  wishlistCount: number;
  onOpenCart: () => void;
  searchQuery: string;
  onSearchSubmit: (q: string) => void;
  isSignedIn: boolean;
  isAdmin: boolean;
}

export const HeaderAndAnnouncement: React.FC<HeaderProps> = ({
  settings,
  currentView,
  onNavigate,
  cartCount,
  wishlistCount,
  onOpenCart,
  searchQuery,
  onSearchSubmit,
  isSignedIn,
  isAdmin,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftSearch, setDraftSearch] = useState(searchQuery);

  const messages = settings.announcements.length > 0
    ? settings.announcements
    : [
        'Premium Kurti Collection',
        'Flat 38% Off — Festive Pricing ₹1,599',
        'Latest Trending Designs',
        'All India Delivery Available',
        '14 Days Return & Exchange Policy',
        'Prepaid Orders Only – COD Not Available',
      ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(draftSearch.trim());
    setSearchOpen(false);
  };

  return (
    <div className="sticky top-0 z-40 w-full">
      {/* Slim Announcement Bar — Seamless LEFT TO RIGHT continuous scrolling */}
      <div className="gloss-peach-soft border-b hairline-rose overflow-hidden h-9 flex items-center select-none">
        <div className="marquee-track text-[12.5px] sm:text-[13px] font-medium tracking-[0.05em] text-[#362620]">
          {[...messages, ...messages, ...messages, ...messages].map((msg, idx) => (
            <span key={`${msg}-${idx}`} className="inline-flex items-center whitespace-nowrap px-5 shrink-0">
              {msg}
              <span className="ml-5 text-[#A95F59]" aria-hidden="true">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Header — compact brand name, slightly zoomed-out full logo, guaranteed visible icons */}
      <header className="bg-[#F5EBDD]/95 backdrop-blur-md border-b hairline-rose shadow-xs">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-6">
          {/* Left: Mobile Menu + Compact Logo + Refined Brand Name */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-[#49362E] hover:bg-[#C98278]/20 transition-colors cursor-pointer shrink-0"
            >
              <Menu size={20} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 cursor-pointer group"
              aria-label="Amulya Clothing Home"
            >
              {/* Perfectly circular edge-to-edge HD logo container */}
              <div className="w-10 h-10 sm:w-11 sm:h-11 aspect-square rounded-full overflow-hidden shrink-0 flex items-center justify-center">
                <SafeImage
                  src={settings.logoUrl || BRAND_LOGO_URL}
                  alt="Amulya Clothing logo"
                  loading="eager"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <span className="font-serif text-[15px] sm:text-[18px] lg:text-[20px] font-semibold tracking-[0.07em] text-[#362620] whitespace-nowrap leading-none truncate">
                AMULYA CLOTHING
              </span>
            </button>
          </div>

          {/* Center: Clean single-line text nav links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-7 text-[15px] font-medium text-[#49362E] shrink-0" aria-label="Primary navigation">
            {[
              { label: 'Home', view: 'home' as AppView },
              { label: 'Collections', view: 'shop' as AppView },
              { label: 'About', view: 'about' as AppView },
              { label: 'Contact', view: 'contact' as AppView },
            ].map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  currentView === item.view
                    ? 'border-[#A95F59] text-[#32231D]'
                    : 'border-transparent hover:border-[#C98278] hover:text-[#32231D]'
                }`}
              >
                {item.label}
              </button>
            ))}
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  currentView === 'admin'
                    ? 'border-[#A95F59] text-[#32231D]'
                    : 'border-transparent hover:border-[#C98278] text-[#A95F59]'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Right: Always-visible Search, Wishlist, and Shopping Bag icons */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setDraftSearch(searchQuery);
                setSearchOpen((v) => !v);
              }}
              aria-label="Search products"
              className="p-2 rounded-full text-[#49362E] hover:bg-[#C98278]/20 transition-colors cursor-pointer shrink-0"
            >
              <Search size={19} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('account')}
              aria-label={isSignedIn ? 'My account' : 'Sign in'}
              className="hidden sm:inline-flex p-2 rounded-full text-[#49362E] hover:bg-[#C98278]/20 transition-colors cursor-pointer shrink-0"
            >
              <User size={19} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('wishlist')}
              aria-label={`Wishlist (${wishlistCount})`}
              className="relative p-2 rounded-full text-[#49362E] hover:bg-[#C98278]/20 transition-colors cursor-pointer shrink-0"
            >
              <Heart size={19} />
              {wishlistCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#A95F59] text-[#F5EBDD] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping cart (${cartCount})`}
              className="relative p-2 rounded-full text-[#49362E] hover:bg-[#C98278]/20 transition-colors cursor-pointer shrink-0"
            >
              <ShoppingBag size={19} />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#49362E] text-[#F5EBDD] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t hairline-rose bg-[#E8D9C5] animate-fade-in">
            <form
              onSubmit={handleSubmit}
              className="max-w-[780px] mx-auto px-4 py-3 flex items-center gap-3"
            >
              <Search size={18} className="text-[#6A5248] shrink-0" />
              <input
                type="search"
                autoFocus
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                placeholder="Search kurtis, Anarkali suits, lehengas, or fabric..."
                className="flex-1 bg-transparent text-[15px] text-[#362620] placeholder:text-[#785E53] focus:outline-none"
              />
              <button
                type="submit"
                className="gloss-rose px-4 py-2 rounded-lg text-[14px] font-medium text-[#F5EBDD] whitespace-nowrap cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 text-[#6A5248] hover:text-[#362620] cursor-pointer"
              >
                <X size={18} />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#32231D]/50 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative w-[300px] max-w-[85vw] h-full bg-[#F5EBDD] border-r hairline-rose p-6 flex flex-col justify-between overflow-y-auto animate-fade-in">
            <div>
              <div className="flex items-center justify-between pb-5 border-b hairline-rose">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 aspect-square rounded-full overflow-hidden shrink-0">
                    <SafeImage
                      src={settings.logoUrl || BRAND_LOGO_URL}
                      alt="Amulya Clothing"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                  <span className="font-serif text-[17px] font-semibold tracking-[0.07em] text-[#362620]">
                    AMULYA
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-2 rounded-lg text-[#49362E] hover:bg-[#C98278]/20 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="mt-6 flex flex-col gap-1">
                {[
                  { label: 'Home', view: 'home' as AppView },
                  { label: 'All Products', view: 'shop' as AppView },
                  { label: 'Kurtis', view: 'shop' as AppView, category: 'Kurtis' },
                  { label: 'Anarkali Suits', view: 'shop' as AppView, category: 'Anarkali Suits' },
                  { label: 'Festive Lehengas', view: 'shop' as AppView, category: 'Festive Lehengas' },
                  { label: 'Ethnic Wear', view: 'shop' as AppView, category: 'Ethnic Wear' },
                  { label: 'My Wishlist', view: 'wishlist' as AppView },
                  { label: isSignedIn ? 'My Account' : 'Sign In / Account', view: 'account' as AppView },
                  ...(isAdmin ? [{ label: 'Admin Dashboard', view: 'admin' as AppView }] : []),
                ].map((link) => (
                  <button
                    key={link.label}
                    type="button"
                    onClick={() => {
                      onNavigate(link.view, link.category);
                      setMenuOpen(false);
                    }}
                    className="text-left px-3 py-3 rounded-lg text-[16px] font-medium text-[#362620] hover:bg-[#C98278]/20 transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                ))}
              </div>

              <div className="mt-6 pt-5 border-t hairline-rose flex flex-col gap-1 text-[15px] text-[#6A5248]">
                {[
                  { label: 'About Us', view: 'about' as AppView },
                  { label: 'Contact Us', view: 'contact' as AppView },
                  { label: 'Shipping Policy', view: 'shipping' as AppView },
                  { label: '14 Days Return & Exchange', view: 'returns' as AppView },
                  { label: 'Privacy Policy', view: 'privacy' as AppView },
                  { label: 'Terms & Conditions', view: 'terms' as AppView },
                  { label: 'Refund Policy', view: 'refund' as AppView },
                ].map((p) => (
                  <button
                    key={p.view}
                    type="button"
                    onClick={() => {
                      onNavigate(p.view);
                      setMenuOpen(false);
                    }}
                    className="text-left px-3 py-2 rounded-lg hover:bg-[#C98278]/15 transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4 border-t hairline-rose text-[13px] text-[#6A5248]">
              <p className="font-medium text-[#49362E]">All India Delivery Available</p>
              <p>Prepaid Orders Only – COD Not Available</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
