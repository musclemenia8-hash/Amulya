import React, { useEffect, useState } from 'react';
import { Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatINR } from '../data/brandCatalog';
import { createPrepaidOrder, fetchActiveDiscounts } from '../lib/storeService';
import { CartItem, DiscountCode, OrderRecord, SiteSettings, UserProfile } from '../types';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onProceedCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedCheckout,
}) => {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#2E1E19]/50 backdrop-blur-xs" onClick={onClose} />
      <aside className="relative w-full max-w-[440px] h-full bg-[#EFE4D3] border-l hairline-rose flex flex-col animate-fade-in">
        <div className="px-6 py-5 border-b hairline-rose flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag size={20} className="text-[#49352F]" />
            <h2 className="font-serif text-[26px] font-semibold text-[#34231E]">Shopping Cart</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-2 rounded-lg text-[#49352F] hover:bg-[#EBC9C5]/60 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag size={36} className="text-[#9E756F] mb-3" />
              <p className="font-serif text-[24px] text-[#34231E] mb-1">Your cart is empty</p>
              <p className="text-[15px] text-[#6C534A]">
                Explore our luxury kurtis and ethnic wear to begin shopping.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="flex gap-4 pb-4 border-b hairline-rose last:border-b-0"
              >
                <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden bg-[#E5D7C2] shrink-0">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-[19px] font-semibold text-[#34231E] leading-tight">
                        {item.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-[#7D6359] hover:text-[#34231E] cursor-pointer"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <p className="text-[13px] text-[#6C534A] mt-0.5">
                      Size {item.size}
                      {item.color ? ` · ${item.color}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border hairline-rose rounded-lg bg-[#FAF4EC]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, -1)}
                        aria-label="Decrease quantity"
                        className="w-8 h-8 flex items-center justify-center text-[#49352F] cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center text-[14px] font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, 1)}
                        aria-label="Increase quantity"
                        className="w-8 h-8 flex items-center justify-center text-[#49352F] cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      {item.originalPrice && item.originalPrice > item.price && (
                        <span className="text-[12px] text-[#7D6359] line-through">
                          {formatINR(item.originalPrice * item.quantity)}
                        </span>
                      )}
                      <span className="text-[16px] font-semibold text-[#362620]">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 border-t hairline-rose bg-[#E9DAC5]/90 space-y-4">
            <div className="flex items-center justify-between text-[16px]">
              <span className="text-[#5D433B]">Subtotal</span>
              <span className="font-semibold text-[#34231E] tabular-nums">{formatINR(subtotal)}</span>
            </div>
            <p className="text-[13px] text-[#6C534A]">
              Prepaid Orders Only – COD Not Available. All India Delivery.
            </p>
            <button
              type="button"
              onClick={onProceedCheckout}
              className="w-full py-3.5 rounded-xl bg-[#49352F] text-[#FBF5EC] text-[16px] font-semibold hover:bg-[#34231E] transition cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

interface CheckoutViewProps {
  items: CartItem[];
  settings: SiteSettings;
  user: { uid: string; displayName: string | null; email: string | null } | null;
  profile: UserProfile | null;
  initialPromoCode?: string;
  onRequestSignIn: () => void;
  onOrderCreated: (order: OrderRecord) => void;
  onBackToShop: () => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  settings,
  user,
  profile,
  initialPromoCode,
  onRequestSignIn,
  onOrderCreated,
  onBackToShop,
}) => {
  const [customerName, setCustomerName] = useState(profile?.name || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [notes, setNotes] = useState('');

  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [promoInput, setPromoInput] = useState(initialPromoCode || '');
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountCode | null>(null);
  const [freeShippingApplied, setFreeShippingApplied] = useState(false);
  const [promoMsg, setPromoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [placedOrder, setPlacedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    fetchActiveDiscounts().then((list) => {
      setDiscounts(list);
      if (initialPromoCode) {
        const clean = initialPromoCode.trim().toUpperCase();
        setPromoInput(clean);
        if (clean === 'FREESHIP') {
          setFreeShippingApplied(true);
          setAppliedDiscount(null);
          setPromoMsg('Spin the Wheel reward FREESHIP applied — free All-India shipping.');
        } else {
          const match = list.find((d) => d.code === clean && d.active);
          if (match) {
            setAppliedDiscount(match);
            setFreeShippingApplied(false);
            setPromoMsg(`Spin the Wheel code ${match.code} applied.`);
          }
        }
      }
    });
  }, [initialPromoCode]);

  useEffect(() => {
    if (profile) {
      if (!customerName) setCustomerName(profile.name);
      if (!phone && profile.phone) setPhone(profile.phone);
      if (!email) setEmail(profile.email);
    }
  }, [profile]);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = appliedDiscount && subtotal >= appliedDiscount.minOrderAmount
    ? appliedDiscount.discountType === 'percentage'
      ? Math.round((subtotal * appliedDiscount.value) / 100)
      : Math.min(subtotal, appliedDiscount.value)
    : 0;
  const shippingFee = freeShippingApplied
    ? 0
    : settings.freeShippingThreshold > 0 && subtotal >= settings.freeShippingThreshold
    ? 0
    : settings.shippingFee || 0;
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);

  const applyPromo = () => {
    setPromoMsg('');
    const code = promoInput.trim().toUpperCase();
    if (code === 'FREESHIP') {
      setFreeShippingApplied(true);
      setAppliedDiscount(null);
      setPromoMsg('Code FREESHIP applied — complimentary All-India shipping.');
      return;
    }
    const match = discounts.find((d) => d.code === code && d.active);
    if (!match) {
      setAppliedDiscount(null);
      setFreeShippingApplied(false);
      setPromoMsg('No active discount code matches that entry.');
      return;
    }
    if (subtotal < match.minOrderAmount) {
      setAppliedDiscount(null);
      setPromoMsg(`Minimum order amount for ${match.code} is ${formatINR(match.minOrderAmount)}.`);
      return;
    }
    setFreeShippingApplied(false);
    setAppliedDiscount(match);
    setPromoMsg(`Code ${match.code} applied.`);
  };

  const handleSelectSavedAddress = (idx: number) => {
    const a = profile?.savedAddresses[idx];
    if (!a) return;
    setCustomerName(a.fullName);
    setPhone(a.phone);
    setAddress(a.addressLine);
    setCity(a.city);
    setState(a.state);
    setPinCode(a.pinCode);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (items.length === 0) return;

    setSubmitting(true);
    try {
      const orderNumber = `AML-${Date.now().toString().slice(-6)}`;
      const order = await createPrepaidOrder({
        orderNumber,
        userId: user.uid,
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        pinCode: pinCode.trim(),
        items: items.map((i) => ({
          productId: i.productId,
          productCode: i.productCode,
          name: i.name,
          price: i.price,
          size: i.size,
          color: i.color,
          quantity: i.quantity,
          imageUrl: i.imageUrl,
        })),
        subtotal,
        discountAmount,
        discountCode: appliedDiscount?.code || (freeShippingApplied ? 'FREESHIP' : undefined),
        shippingFee,
        totalAmount,
        paymentMethod: 'PREPAID',
        paymentStatus: 'pending_verification',
        orderStatus: 'awaiting_payment',
        notes: notes.trim(),
      });
      setPlacedOrder(order);
      onOrderCreated(order);
    } catch {
      setErrorMsg('Unable to submit your order right now. Please verify your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="max-w-[720px] mx-auto px-4 py-14 pb-28">
        <div className="cream-surface border hairline-rose rounded-2xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-[#49352F]">
            <ShieldCheck size={28} />
            <h1 className="font-serif text-[34px] font-semibold leading-tight">
              Order Recorded — Awaiting Prepaid Verification
            </h1>
          </div>
          <p className="text-[16px] text-[#49352F]">
            Reference number <strong className="tabular-nums">{placedOrder.orderNumber}</strong> has been created for{' '}
            <strong className="tabular-nums">{formatINR(placedOrder.totalAmount)}</strong>.
          </p>
          <div className="p-4 rounded-xl bg-[#EBC9C5]/45 border hairline-rose text-[15px] text-[#3B2823] space-y-2">
            <p className="font-semibold">Payment Status: Pending Verified Payment</p>
            <p>
              Orders are confirmed only after verified prepaid payment confirmation from our payment provider
              (COD is not available). You can track this order and add a payment reference inside your Account.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToShop}
            className="gloss-rose px-6 py-3 rounded-xl text-[15px] font-semibold text-[#34231E] cursor-pointer"
          >
            Continue Browsing
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-[680px] mx-auto px-4 py-20 text-center pb-28">
        <h1 className="font-serif text-[36px] font-semibold text-[#34231E] mb-3">Checkout</h1>
        <p className="text-[16px] text-[#6C534A] mb-6">Your shopping cart is currently empty.</p>
        <button
          type="button"
          onClick={onBackToShop}
          className="gloss-rose px-7 py-3.5 rounded-xl text-[15px] font-semibold text-[#34231E] cursor-pointer"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-28 animate-fade-in">
      <div className="mb-8">
        <h1 className="font-serif text-[40px] font-semibold text-[#34231E]">Prepaid Checkout</h1>
        <p className="text-[15px] text-[#6C534A] mt-1">
          COD Not Available. Prepaid Orders Only · All India Delivery Available.
        </p>
      </div>

      {!user && (
        <div className="mb-8 cream-surface border hairline-rose rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-[15px] text-[#3B2823]">
            Please sign in to place a verified prepaid order and track delivery updates.
          </p>
          <button
            type="button"
            onClick={onRequestSignIn}
            className="gloss-rose px-5 py-2.5 rounded-xl text-[14px] font-semibold text-[#34231E] whitespace-nowrap cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Shipping Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="cream-surface border hairline-rose rounded-2xl p-6 sm:p-7 space-y-5">
            <h2 className="font-serif text-[28px] font-semibold text-[#34231E]">Delivery Details</h2>

            {profile && profile.savedAddresses.length > 0 && (
              <div>
                <p className="text-[14px] font-medium text-[#5D433B] mb-2">Use a saved address</p>
                <div className="flex flex-wrap gap-2">
                  {profile.savedAddresses.map((addr, i) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(i)}
                      className="px-3.5 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px] text-[#3B2823] hover:bg-[#EBC9C5]/50 cursor-pointer"
                    >
                      {addr.label} · {addr.city}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[14px] font-medium mb-1.5">Full Name *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-medium mb-1.5">Mobile Number *</label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[14px] font-medium mb-1.5">Email Address (optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
              />
            </div>

            <div>
              <label className="block text-[14px] font-medium mb-1.5">Full Delivery Address *</label>
              <textarea
                required
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House/Flat No., Street, Landmark"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[14px] font-medium mb-1.5">City *</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-medium mb-1.5">State *</label>
                <input
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-medium mb-1.5">PIN Code *</label>
                <input
                  required
                  maxLength={10}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[14px] font-medium mb-1.5">Order Notes (optional)</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Sizing or delivery preferences"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
              />
            </div>
          </div>

          {/* Payment Method Policy Block */}
          <div className="cream-surface border hairline-rose rounded-2xl p-6 space-y-2">
            <h2 className="font-serif text-[26px] font-semibold text-[#34231E]">
              Payment Method: Prepaid Only
            </h2>
            <p className="text-[15px] font-semibold text-[#7B4D49]">
              COD NOT AVAILABLE — Prepaid Orders Only
            </p>
            <p className="text-[14px] text-[#5D433B] leading-relaxed">
              {settings.paymentGatewayConfigured
                ? `Verified online payment enabled via ${settings.paymentProvider}.`
                : 'Live payment gateway keys (Razorpay / Cashfree) are not yet connected on this storefront. Placing this order records it as Awaiting Verified Payment — no fake payment confirmation is generated.'}
            </p>
          </div>
        </div>

        {/* Right: Summary */}
        <div className="lg:col-span-5 cream-surface border hairline-rose rounded-2xl p-6 sm:p-7 space-y-5 lg:sticky lg:top-32">
          <h2 className="font-serif text-[28px] font-semibold text-[#34231E]">Order Summary</h2>

          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.key} className="flex items-center gap-3 pb-3 border-b hairline-rose last:border-b-0">
                <div className="w-14 aspect-[3/4] rounded-lg overflow-hidden bg-[#E5D7C2] shrink-0">
                  <SafeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover object-top" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-serif text-[18px] font-semibold text-[#34231E] leading-tight truncate">
                    {item.name}
                  </p>
                  <p className="text-[13px] text-[#6C534A]">
                    Size {item.size} × {item.quantity}
                  </p>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  {item.originalPrice && item.originalPrice > item.price && (
                    <p className="text-[11.5px] text-[#7D6359] line-through">
                      {formatINR(item.originalPrice * item.quantity)}
                    </p>
                  )}
                  <span className="text-[15px] font-semibold text-[#362620]">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Discount Code */}
          <div className="pt-2 border-t hairline-rose">
            <div className="flex gap-2">
              <input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Discount code"
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px] uppercase"
              />
              <button
                type="button"
                onClick={applyPromo}
                className="px-4 py-2 rounded-xl gloss-peach text-[14px] font-medium text-[#34231E] cursor-pointer"
              >
                Apply
              </button>
            </div>
            {promoMsg && <p className="text-[13px] text-[#6C534A] mt-1.5">{promoMsg}</p>}
          </div>

          <div className="space-y-2 pt-3 border-t hairline-rose text-[15px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#5D433B]">Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#7B4D49]">
                <span>Discount ({appliedDiscount?.code})</span>
                <span>−{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#5D433B]">Shipping</span>
              <span>{shippingFee === 0 ? 'Free' : formatINR(shippingFee)}</span>
            </div>
            <div className="flex justify-between pt-3 border-t hairline-rose text-[19px] font-semibold text-[#34231E]">
              <span>Payable Total</span>
              <span>{formatINR(totalAmount)}</span>
            </div>
          </div>

          {errorMsg && <p className="text-[14px] text-[#8E352E] font-medium">{errorMsg}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 rounded-xl bg-[#49352F] text-[#FBF5EC] text-[16px] font-semibold hover:bg-[#34231E] disabled:opacity-60 transition cursor-pointer"
          >
            {user
              ? submitting
                ? 'Recording Order...'
                : 'Submit Prepaid Order Request'
              : 'Sign In to Continue'}
          </button>
        </div>
      </form>
    </div>
  );
};
