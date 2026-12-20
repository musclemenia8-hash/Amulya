import React, { useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { BRAND_LOGO_URL, DEFAULT_BRAND_INTRO, DEFAULT_BUSINESS_ADDRESS } from '../data/brandCatalog';
import { submitContactInquiry } from '../lib/storeService';
import { AppView, SiteSettings } from '../types';
import { SafeImage } from './SafeImage';

interface PolicyOrInfoProps {
  view: AppView;
  settings: SiteSettings;
}

export const InfoPages: React.FC<PolicyOrInfoProps> = ({ view, settings }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState('');

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSentNotice('');
    try {
      await submitContactInquiry({ name, phone, email, message });
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
      setSentNotice('Thank you for reaching out to Amulya Clothing. Your message has been received.');
    } catch {
      setSentNotice('We could not send your message right now. Please try again shortly.');
    } finally {
      setSending(false);
    }
  };

  if (view === 'about') {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-14 pb-28 animate-fade-in">
        <div className="text-center mb-12">
          <div className="w-24 h-24 aspect-square rounded-full overflow-hidden mx-auto mb-5">
            <SafeImage src={settings.logoUrl || BRAND_LOGO_URL} alt="Amulya Clothing" className="w-full h-full object-cover object-center" />
          </div>
          <h1 className="font-serif text-[44px] sm:text-[52px] font-semibold text-[#34231E] leading-tight">
            About Amulya Clothing
          </h1>
        </div>
        <div className="cream-surface border hairline-rose rounded-2xl p-8 sm:p-10 space-y-6 text-[17px] leading-relaxed text-[#49352F]">
          <p>{settings.brandIntro || DEFAULT_BRAND_INTRO}</p>
          <p>
            Based in Surat, Gujarat, our boutique focuses exclusively on refined Indian ethnic wear — featuring curated kurtis, luminous tissue silk Anarkali suits, and festive lehenga sets presented through authentic studio photography.
          </p>
          <p className="text-[15px] text-[#6C534A] pt-4 border-t hairline-rose">
            Studio Address: {settings.address || DEFAULT_BUSINESS_ADDRESS}
          </p>
        </div>
      </div>
    );
  }

  if (view === 'contact') {
    return (
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-14 pb-28 animate-fade-in">
        <h1 className="font-serif text-[44px] font-semibold text-[#34231E] mb-3">Contact Us</h1>
        <p className="text-[16px] text-[#6C534A] mb-10">
          Connect with Amulya Clothing for sizing guidance, order assistance, or boutique inquiries.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 cream-surface border hairline-rose rounded-2xl p-7 space-y-6">
            <div className="flex items-start gap-3">
              <MapPin size={20} className="shrink-0 mt-1 text-[#8E5955]" />
              <div>
                <h2 className="font-serif text-[22px] font-semibold text-[#34231E] mb-1">Business Address</h2>
                <p className="text-[15px] text-[#49352F] leading-relaxed">
                  {settings.address || DEFAULT_BUSINESS_ADDRESS}
                </p>
              </div>
            </div>

            {settings.phoneVerified && settings.verifiedPhone && (
              <div className="flex items-start gap-3">
                <Phone size={20} className="shrink-0 mt-1 text-[#8E5955]" />
                <div>
                  <h2 className="font-serif text-[22px] font-semibold text-[#34231E] mb-1">Phone</h2>
                  <p className="text-[15px] text-[#49352F] tabular-nums">{settings.verifiedPhone}</p>
                </div>
              </div>
            )}

            {settings.email && (
              <div className="flex items-start gap-3">
                <Mail size={20} className="shrink-0 mt-1 text-[#8E5955]" />
                <div>
                  <h2 className="font-serif text-[22px] font-semibold text-[#34231E] mb-1">Email</h2>
                  <p className="text-[15px] text-[#49352F]">{settings.email}</p>
                </div>
              </div>
            )}

            {!settings.phoneVerified && !settings.email && (
              <p className="text-[14px] text-[#6C534A] pt-3 border-t hairline-rose">
                Verified phone, WhatsApp, email, and social media links can be added in Admin Dashboard → Website Settings once confirmed by the brand owner.
              </p>
            )}
          </div>

          <form onSubmit={handleInquiry} className="lg:col-span-7 cream-surface border hairline-rose rounded-2xl p-7 space-y-4">
            <h2 className="font-serif text-[28px] font-semibold text-[#34231E]">Send a Message</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name *"
                className="px-4 py-3 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile Number *"
                className="px-4 py-3 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
              />
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address (optional)"
              className="w-full px-4 py-3 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
            />
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How may we help you? *"
              className="w-full px-4 py-3 rounded-xl bg-[#FAF4EC] border hairline-rose text-[15px]"
            />
            {sentNotice && <p className="text-[14px] font-medium text-[#5D3C36]">{sentNotice}</p>}
            <button
              type="submit"
              disabled={sending}
              className="gloss-rose px-7 py-3.5 rounded-xl text-[15px] font-semibold text-[#34231E] cursor-pointer disabled:opacity-60"
            >
              {sending ? 'Sending...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const policyMap: Record<string, { title: string; body: string[] }> = {
    shipping: {
      title: 'Shipping Policy',
      body: [
        'All India Delivery Available across serviceable PIN codes.',
        settings.shippingEstimateText ||
          'Dispatch timelines, courier partners, and tracking details are configured by Amulya Clothing upon verified prepaid payment confirmation.',
        settings.shippingFee > 0
          ? `Standard shipping charge: ₹${settings.shippingFee}${
              settings.freeShippingThreshold > 0
                ? ` (Free shipping on orders above ₹${settings.freeShippingThreshold}).`
                : '.'
            }`
          : 'Shipping charges (if applicable) are displayed transparently at checkout before order submission.',
        'Important: Prepaid Orders Only – Cash on Delivery (COD) is not available.',
      ],
    },
    returns: {
      title: '14 Days Return & Exchange Policy',
      body: [
        settings.returnPolicyText ||
          'We offer a 14 Days Return & Exchange Policy from delivery date.',
        'To initiate a return or exchange request, sign in to your Customer Account, open Order History, and select your delivered order.',
        'Specific eligibility rules, item conditions, and refund processing schedules can be configured directly by the brand owner in Admin Dashboard → Website Settings.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      body: [
        'Amulya Clothing collects only the details required to fulfill your ethnic wear orders and manage your customer account, including your name, mobile number, email address, and delivery address.',
        'Customer profile records and order histories are strictly isolated so only you and authorized brand administrators may access them.',
        'Payment card or UPI credentials are never stored directly inside our storefront database.',
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      body: [
        'All orders placed on Amulya Clothing are strictly Prepaid Only (COD is not available).',
        'Orders are confirmed only after verified payment confirmation from our integrated payment provider.',
        'Product photographs represent the authentic garments photographed for Amulya Clothing; subtle lighting variations may appear across screens.',
      ],
    },
    refund: {
      title: 'Refund Policy',
      body: [
        'Approved returns under our 14 Days Return & Exchange Policy are processed back to the original verified prepaid payment method after review by the Amulya Clothing team.',
        'Exact refund timelines and conditions are maintained by the brand owner through Website Settings.',
      ],
    },
  };

  const page = policyMap[view] || policyMap.shipping;

  return (
    <div className="max-w-[860px] mx-auto px-4 sm:px-6 lg:px-8 py-14 pb-28 animate-fade-in">
      <h1 className="font-serif text-[42px] font-semibold text-[#34231E] mb-8">{page.title}</h1>
      <div className="cream-surface border hairline-rose rounded-2xl p-8 space-y-5 text-[16px] leading-relaxed text-[#49352F]">
        {page.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  );
};

interface FooterProps {
  settings: SiteSettings;
  onNavigate: (view: AppView, category?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, onNavigate }) => {
  return (
    <footer className="mt-16 gloss-footer text-[#F5EBDD] pb-44">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 items-start">
        {/* Brand Intro */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 aspect-square rounded-full overflow-hidden shrink-0">
              <SafeImage
                src={settings.logoUrl || BRAND_LOGO_URL}
                alt="Amulya Clothing logo"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <span className="font-serif text-[21px] font-semibold tracking-[0.06em] text-[#F5EBDD]">
              AMULYA CLOTHING
            </span>
          </div>
          <p className="text-[14.5px] text-[#F5EBDD]/90 leading-relaxed">
            {settings.brandIntro || DEFAULT_BRAND_INTRO}
          </p>
        </div>

        {/* Quick Links & Categories */}
        <div className="lg:col-span-2">
          <h3 className="font-serif text-[22px] font-semibold text-[#F5EBDD] mb-4">Quick Links</h3>
          <ul className="space-y-2 text-[14.5px] text-[#F5EBDD]/90">
            {[
              { label: 'Home', view: 'home' as AppView },
              { label: 'All Products', view: 'shop' as AppView },
              { label: 'Kurtis', view: 'shop' as AppView, category: 'Kurtis' },
              { label: 'Anarkali Suits', view: 'shop' as AppView, category: 'Anarkali Suits' },
              { label: 'Festive Lehengas', view: 'shop' as AppView, category: 'Festive Lehengas' },
              { label: 'About Us', view: 'about' as AppView },
              { label: 'Contact Us', view: 'contact' as AppView },
            ].map((item) => (
              <li key={item.label}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.view, item.category)}
                  className="hover:text-[#FFFBF6] underline-offset-4 hover:underline transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Support & Policies */}
        <div className="lg:col-span-2">
          <h3 className="font-serif text-[22px] font-semibold text-[#F5EBDD] mb-4">Policies</h3>
          <ul className="space-y-2 text-[14.5px] text-[#F5EBDD]/90">
            {[
              { label: 'Shipping Policy', view: 'shipping' as AppView },
              { label: 'Return & Exchange', view: 'returns' as AppView },
              { label: 'Privacy Policy', view: 'privacy' as AppView },
              { label: 'Terms & Conditions', view: 'terms' as AppView },
              { label: 'Refund Policy', view: 'refund' as AppView },
              { label: 'My Account', view: 'account' as AppView },
            ].map((item) => (
              <li key={item.label}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  className="hover:text-[#FFFBF6] underline-offset-4 hover:underline transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact Info */}
        <div className="lg:col-span-2 space-y-2.5 text-[14px] text-[#F5EBDD]/92">
          <h3 className="font-serif text-[22px] font-semibold text-[#F5EBDD] mb-4">Visit Us</h3>
          <p className="leading-relaxed">
            {settings.address || DEFAULT_BUSINESS_ADDRESS}
          </p>
          {settings.phoneVerified && settings.verifiedPhone && (
            <p className="tabular-nums">{settings.verifiedPhone}</p>
          )}
          {settings.email && <p>{settings.email}</p>}
          <p className="pt-2 font-semibold text-[#FFFBF6]">
            Prepaid Orders Only – COD Not Available
          </p>
          <p className="text-[13px] text-[#F5EBDD]/82">
            All India Delivery · 14 Days Return &amp; Exchange
          </p>
          {(settings.instagramUrl || settings.facebookUrl) && (
            <div className="flex gap-4 pt-2 text-[13.5px] font-medium">
              {settings.instagramUrl && (
                <a href={settings.instagramUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  Instagram
                </a>
              )}
              {settings.facebookUrl && (
                <a href={settings.facebookUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  Facebook
                </a>
              )}
            </div>
          )}
        </div>

        {/* One Promotional Video inside Footer */}
        <div className="lg:col-span-3 space-y-2.5">
          <h3 className="font-serif text-[22px] font-semibold text-[#F5EBDD] mb-3">Brand Film</h3>
          <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-[#F5EBDD]/35 bg-[#32231D] shadow-lg">
            <video
              src="/assets/aistudio/gemini_generated_video_26e41137_ae362372.mp4"
              poster="/assets/aistudio/IMG-20261219-WA0068_75750bc6.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="none"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-[12.5px] text-[#F5EBDD]/85 italic">
            Crafted elegance for modern Indian celebrations.
          </p>
        </div>
      </div>

      <div className="border-t border-[#F5EBDD]/25 py-5 px-4 text-center text-[13px] text-[#F5EBDD]/85">
        © {new Date().getFullYear()} Amulya Clothing. All rights reserved.
      </div>
    </footer>
  );
};
