import React, { useEffect, useState } from 'react';
import { LogOut, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import { formatINR } from '../data/brandCatalog';
import {
  createReturnRequest,
  fetchUserOrders,
  submitPaymentReference,
  updateUserProfileData,
} from '../lib/storeService';
import { OrderRecord, SavedAddress, UserProfile } from '../types';

interface AccountViewProps {
  user: { uid: string; displayName: string | null; email: string | null; photoURL: string | null } | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onProfileUpdated: (profile: UserProfile) => void;
  onOpenAdmin: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  profile,
  isAdmin,
  onSignIn,
  onSignOut,
  onProfileUpdated,
  onOpenAdmin,
}) => {
  const [tab, setTab] = useState<'orders' | 'profile' | 'addresses'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saveMsg, setSaveMsg] = useState('');

  const [newAddr, setNewAddr] = useState<Omit<SavedAddress, 'id'>>({
    label: 'Home',
    fullName: '',
    phone: '',
    addressLine: '',
    city: '',
    state: '',
    pinCode: '',
  });

  const [paymentRefDraft, setPaymentRefDraft] = useState<Record<string, string>>({});
  const [returnDraft, setReturnDraft] = useState<{ orderId: string; orderNumber: string; type: 'return' | 'exchange'; reason: string } | null>(null);
  const [orderNotice, setOrderNotice] = useState('');

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    setLoadingOrders(true);
    fetchUserOrders(user.uid)
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-[540px] mx-auto px-4 py-20 pb-28">
        <div className="cream-surface border hairline-rose rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 rounded-full gloss-peach mx-auto flex items-center justify-center text-[#34231E]">
            <User size={28} />
          </div>
          <h1 className="font-serif text-[36px] font-semibold text-[#34231E]">Customer Account</h1>
          <p className="text-[16px] text-[#5D433B]">
            Sign in securely with Google to view order history, manage saved delivery addresses, sync your wishlist, and submit return requests.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="w-full py-3.5 rounded-xl bg-[#49352F] text-[#FBF5EC] text-[16px] font-semibold hover:bg-[#34231E] transition cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaveMsg('');
    await updateUserProfileData(user.uid, {
      name,
      phone,
      savedAddresses: profile.savedAddresses,
    });
    onProfileUpdated({ ...profile, name, phone });
    setSaveMsg('Profile updated.');
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const updatedList = [
      ...profile.savedAddresses,
      { ...newAddr, id: `addr-${Date.now()}` },
    ].slice(0, 10);
    await updateUserProfileData(user.uid, {
      name: profile.name,
      phone: profile.phone,
      savedAddresses: updatedList,
    });
    onProfileUpdated({ ...profile, savedAddresses: updatedList });
    setNewAddr({ label: 'Home', fullName: '', phone: '', addressLine: '', city: '', state: '', pinCode: '' });
  };

  const handleDeleteAddress = async (id: string) => {
    if (!profile) return;
    const updatedList = profile.savedAddresses.filter((a) => a.id !== id);
    await updateUserProfileData(user.uid, {
      name: profile.name,
      phone: profile.phone,
      savedAddresses: updatedList,
    });
    onProfileUpdated({ ...profile, savedAddresses: updatedList });
  };

  const handleSavePaymentRef = async (orderId: string) => {
    const val = (paymentRefDraft[orderId] || '').trim();
    if (!val) return;
    await submitPaymentReference(orderId, val);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, paymentReference: val } : o)));
    setOrderNotice('Payment reference submitted for verification.');
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnDraft) return;
    await createReturnRequest({
      orderId: returnDraft.orderId,
      orderNumber: returnDraft.orderNumber,
      userId: user.uid,
      requestType: returnDraft.type,
      reason: returnDraft.reason,
    });
    setOrders((prev) =>
      prev.map((o) => (o.id === returnDraft.orderId ? { ...o, orderStatus: 'return_requested' } : o))
    );
    setReturnDraft(null);
    setOrderNotice('Your 14-day return/exchange request has been submitted.');
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-28 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b hairline-rose mb-8">
        <div>
          <h1 className="font-serif text-[38px] font-semibold text-[#34231E]">
            Welcome, {profile?.name || user.displayName || 'Guest'}
          </h1>
          <p className="text-[15px] text-[#6C534A]">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="gloss-peach px-5 py-2.5 rounded-xl text-[14px] font-semibold text-[#34231E] cursor-pointer"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border hairline-rose text-[14px] font-medium text-[#49352F] hover:bg-[#EBC9C5]/40 cursor-pointer"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-7 overflow-x-auto no-scrollbar">
        {[
          { id: 'orders' as const, label: 'Order History', icon: Package },
          { id: 'profile' as const, label: 'Profile', icon: User },
          { id: 'addresses' as const, label: 'Saved Addresses', icon: MapPin },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[15px] font-medium whitespace-nowrap transition cursor-pointer ${
              tab === t.id
                ? 'gloss-rose text-[#34231E]'
                : 'bg-[#F2E8D8] border hairline-rose text-[#5D433B]'
            }`}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </div>

      {orderNotice && (
        <div className="mb-5 p-4 rounded-xl bg-[#EBC9C5]/50 border hairline-rose text-[14px] font-medium text-[#34231E]">
          {orderNotice}
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingOrders ? (
            <p className="text-[#6C534A]">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <div className="cream-surface border hairline-rose rounded-2xl p-8 text-center text-[#6C534A]">
              You have not placed any orders yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="cream-surface border hairline-rose rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b hairline-rose">
                  <div>
                    <p className="font-serif text-[23px] font-semibold text-[#34231E] tabular-nums">
                      Order {ord.orderNumber}
                    </p>
                    <p className="text-[13px] text-[#6C534A]">
                      Status: <strong className="capitalize text-[#34231E]">{ord.orderStatus.replace(/_/g, ' ')}</strong>
                      {' · '}Payment: <strong className="capitalize text-[#34231E]">{ord.paymentStatus.replace(/_/g, ' ')}</strong>
                    </p>
                  </div>
                  <p className="text-[20px] font-semibold text-[#34231E] tabular-nums">
                    {formatINR(ord.totalAmount)}
                  </p>
                </div>

                <div className="space-y-2 text-[14px] text-[#49352F]">
                  {ord.items.map((item, idx) => (
                    <div key={`${ord.id}-${idx}`} className="flex justify-between">
                      <span>{item.name} (Size {item.size}) × {item.quantity}</span>
                      <span className="tabular-nums">{formatINR(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>

                {ord.trackingNumber && (
                  <p className="text-[14px] text-[#5D433B]">
                    Tracking Number: <strong className="tabular-nums">{ord.trackingNumber}</strong>
                  </p>
                )}

                {ord.orderStatus === 'awaiting_payment' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      value={paymentRefDraft[ord.id] ?? ord.paymentReference ?? ''}
                      onChange={(e) => setPaymentRefDraft((prev) => ({ ...prev, [ord.id]: e.target.value }))}
                      placeholder="Enter prepaid UTR / payment reference for admin verification"
                      className="flex-1 px-4 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSavePaymentRef(ord.id)}
                      className="gloss-peach px-4 py-2 rounded-xl text-[14px] font-semibold text-[#34231E] cursor-pointer whitespace-nowrap"
                    >
                      Save Reference
                    </button>
                  </div>
                )}

                {ord.orderStatus === 'delivered' && (
                  <button
                    type="button"
                    onClick={() => setReturnDraft({ orderId: ord.id, orderNumber: ord.orderNumber, type: 'return', reason: '' })}
                    className="text-[14px] font-medium text-[#7B4D49] underline underline-offset-4 cursor-pointer"
                  >
                    Request 14-Day Return or Exchange
                  </button>
                )}
              </div>
            ))
          )}

          {returnDraft && (
            <form onSubmit={handleReturnSubmit} className="cream-surface border hairline-rose rounded-2xl p-6 space-y-4">
              <h3 className="font-serif text-[26px] font-semibold text-[#34231E]">
                Return / Exchange Request for {returnDraft.orderNumber}
              </h3>
              <select
                value={returnDraft.type}
                onChange={(e) => setReturnDraft({ ...returnDraft, type: e.target.value as 'return' | 'exchange' })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
              >
                <option value="return">Return</option>
                <option value="exchange">Size / Item Exchange</option>
              </select>
              <input
                required
                value={returnDraft.reason}
                onChange={(e) => setReturnDraft({ ...returnDraft, reason: e.target.value })}
                placeholder="Reason for return or exchange"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
              />
              <div className="flex gap-3">
                <button type="submit" className="gloss-rose px-5 py-2.5 rounded-xl font-semibold text-[#34231E] cursor-pointer">
                  Submit Request
                </button>
                <button type="button" onClick={() => setReturnDraft(null)} className="px-4 py-2.5 rounded-xl border hairline-rose cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-[560px] cream-surface border hairline-rose rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-[28px] font-semibold text-[#34231E]">Profile Details</h2>
          <div>
            <label className="block text-[14px] font-medium mb-1">Full Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
            />
          </div>
          <div>
            <label className="block text-[14px] font-medium mb-1">Email</label>
            <input
              disabled
              value={user.email || ''}
              className="w-full px-4 py-2.5 rounded-xl bg-[#E8DCC7] border hairline-rose text-[15px] opacity-80"
            />
          </div>
          <div>
            <label className="block text-[14px] font-medium mb-1">Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
            />
          </div>
          {saveMsg && <p className="text-[14px] font-medium text-[#5D3C36]">{saveMsg}</p>}
          <button type="submit" className="gloss-rose px-6 py-3 rounded-xl font-semibold text-[#34231E] cursor-pointer">
            Save Profile
          </button>
        </form>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            {(profile?.savedAddresses || []).length === 0 ? (
              <div className="cream-surface border hairline-rose rounded-2xl p-6 text-[#6C534A]">
                No saved addresses yet.
              </div>
            ) : (
              profile?.savedAddresses.map((addr) => (
                <div key={addr.id} className="cream-surface border hairline-rose rounded-2xl p-5 flex justify-between gap-4">
                  <div className="text-[15px] text-[#49352F]">
                    <p className="font-semibold text-[#34231E]">{addr.label} — {addr.fullName}</p>
                    <p>{addr.addressLine}</p>
                    <p>{addr.city}, {addr.state} {addr.pinCode}</p>
                    <p className="text-[#6C534A]">{addr.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="p-2 text-[#7D6359] hover:text-[#34231E] self-start cursor-pointer"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddAddress} className="cream-surface border hairline-rose rounded-2xl p-6 space-y-3">
            <h3 className="font-serif text-[26px] font-semibold text-[#34231E] flex items-center gap-2">
              <Plus size={18} /> Add Delivery Address
            </h3>
            <input required placeholder="Label (Home / Office)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]" />
            <input required placeholder="Full Name" value={newAddr.fullName} onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]" />
            <input required placeholder="Mobile Number" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]" />
            <textarea required rows={2} placeholder="Street Address" value={newAddr.addressLine} onChange={(e) => setNewAddr({ ...newAddr, addressLine: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]" />
            <div className="grid grid-cols-3 gap-2">
              <input required placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
              <input required placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
              <input required placeholder="PIN" value={newAddr.pinCode} onChange={(e) => setNewAddr({ ...newAddr, pinCode: e.target.value })} className="px-3 py-2.5 rounded-xl bg-[#FAF4EC] border hairline-rose text-[14px]" />
            </div>
            <button type="submit" className="w-full gloss-rose py-3 rounded-xl font-semibold text-[#34231E] cursor-pointer">
              Save Address
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
