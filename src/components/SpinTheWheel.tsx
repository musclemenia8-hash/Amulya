import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Gift, Sparkles, X } from 'lucide-react';
import { SPIN_REWARDS } from '../data/brandCatalog';
import { SpinClaimRecord, SpinReward } from '../types';

const COOLDOWN_MS = 24 * 60 * 60 * 1000;

function getStorageKey(userId?: string | null): string {
  return `amulya_spin_claim_v1_${userId || 'guest'}`;
}

function readSpinClaim(userId?: string | null): SpinClaimRecord | null {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpinClaimRecord;
    if (!parsed?.reward?.code || !parsed.claimedAt) return null;
    if (Date.now() - parsed.claimedAt > COOLDOWN_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function pickWeightedReward(rewards: SpinReward[]): { index: number; reward: SpinReward } {
  const totalWeight = rewards.reduce((sum, r) => sum + r.weight, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < rewards.length; i++) {
    r -= rewards[i].weight;
    if (r <= 0) return { index: i, reward: rewards[i] };
  }
  return { index: 0, reward: rewards[0] };
}

interface SpinWheelBodyProps {
  userId?: string | null;
  onApplyCoupon: (code: string, reward: SpinReward) => void;
  compact?: boolean;
}

const SpinWheelCore: React.FC<SpinWheelBodyProps> = ({ userId, onApplyCoupon, compact = false }) => {
  const [claim, setClaim] = useState<SpinClaimRecord | null>(() => readSpinClaim(userId));
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setClaim(readSpinClaim(userId));
  }, [userId]);

  const segments = SPIN_REWARDS;
  const segAngle = 360 / segments.length;

  const wheelPaths = useMemo(() => {
    const cx = 150;
    const cy = 150;
    const radius = 140;
    return segments.map((seg, idx) => {
      const startDeg = idx * segAngle - 90;
      const endDeg = startDeg + segAngle;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const x1 = cx + radius * Math.cos(startRad);
      const y1 = cy + radius * Math.sin(startRad);
      const x2 = cx + radius * Math.cos(endRad);
      const y2 = cy + radius * Math.sin(endRad);
      const midDeg = startDeg + segAngle / 2;
      const midRad = (midDeg * Math.PI) / 180;
      const textX = cx + 90 * Math.cos(midRad);
      const textY = cy + 90 * Math.sin(midRad);
      const pathData = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;
      return { seg, pathData, textX, textY, midDeg };
    });
  }, [segments, segAngle]);

  const handleSpin = () => {
    if (spinning || claim) return;
    setSpinning(true);
    const { index, reward } = pickWeightedReward(segments);
    // Target center of chosen segment at top pointer (0 deg / -90 deg SVG)
    const targetSliceCenter = index * segAngle + segAngle / 2;
    const desiredFinalAngle = 360 - targetSliceCenter;
    const extraSpins = 360 * 5;
    const nextRotation = extraSpins + desiredFinalAngle;
    setRotation(nextRotation);

    window.setTimeout(() => {
      const newClaim: SpinClaimRecord = { reward, claimedAt: Date.now() };
      try {
        localStorage.setItem(getStorageKey(userId), JSON.stringify(newClaim));
      } catch {
        // ignore storage errors
      }
      setClaim(newClaim);
      setSpinning(false);
    }, 4300);
  };

  const handleCopy = async () => {
    if (!claim) return;
    try {
      await navigator.clipboard.writeText(claim.reward.code);
    } catch {
      // fallback ignored
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const remainingHours = claim
    ? Math.max(1, Math.ceil((COOLDOWN_MS - (Date.now() - claim.claimedAt)) / (1000 * 60 * 60)))
    : 0;

  return (
    <div
      className={`grid grid-cols-1 ${
        compact ? 'gap-6' : 'md:grid-cols-12 gap-8 items-center'
      }`}
    >
      {/* Circular Luxury Wheel */}
      <div className={`${compact ? 'mx-auto' : 'md:col-span-5 flex justify-center'}`}>
        <div className={`relative ${compact ? 'w-[248px] h-[248px]' : 'w-[260px] h-[260px] sm:w-[290px] sm:h-[290px]'}`}>
          {/* Top Pointer */}
          <div
            className="absolute left-1/2 -translate-x-1/2 -top-2 z-20 w-0 h-0 border-l-[11px] border-r-[11px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#49362E] drop-shadow"
            aria-hidden="true"
          />

          {/* Decorative outer champagne rim */}
          <div className="w-full h-full rounded-full p-2 bg-gradient-to-br from-[#F5EBDD] via-[#D9C3A2] to-[#A95F59] shadow-lg">
            <svg
              viewBox="0 0 300 300"
              className="w-full h-full rounded-full"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 4.2s cubic-bezier(0.14, 0.85, 0.22, 1)' : 'none',
              }}
              aria-label="Promotional rewards wheel"
            >
              {wheelPaths.map(({ seg, pathData, textX, textY, midDeg }) => (
                <g key={seg.id}>
                  <path d={pathData} fill={seg.color} stroke="#E8D9C5" strokeWidth="2" />
                  <text
                    x={textX}
                    y={textY}
                    fill={seg.textColor}
                    fontSize="13.5"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${midDeg + 90}, ${textX}, ${textY})`}
                    style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.03em' }}
                  >
                    {seg.shortLabel}
                  </text>
                </g>
              ))}
              <circle cx="150" cy="150" r="30" fill="#F5EBDD" stroke="#A95F59" strokeWidth="3" />
              <circle cx="150" cy="150" r="22" fill="#49362E" />
              <text
                x="150"
                y="151"
                fill="#F5EBDD"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="middle"
                style={{ fontFamily: 'Cormorant Garamond, serif', letterSpacing: '0.1em' }}
              >
                AMULYA
              </text>
            </svg>
          </div>
        </div>
      </div>

      {/* Controls & Reward Reveal */}
      <div className={`${compact ? 'text-center' : 'md:col-span-7 text-center md:text-left'} space-y-4`}>
        <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D9C3A2]/45 border hairline-rose text-[12px] font-semibold tracking-[0.12em] text-[#49362E] uppercase`}>
          <Sparkles size={13} className="text-[#A95F59]" />
          Spin the Wheel
        </div>
        <h2 className="font-serif text-[32px] sm:text-[38px] font-semibold text-[#362620] leading-[1.08]">
          Unlock Exclusive Shopping Privileges
        </h2>
        <p className="text-[15px] text-[#5C443B] max-w-md mx-auto md:mx-0">
          Spin once per 24 hours to reveal a verified promotional offer—extra discounts or free All-India shipping applied directly at checkout.
        </p>

        {!claim ? (
          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="gloss-rose px-8 py-3.5 rounded-xl text-[15px] font-semibold tracking-[0.06em] text-[#F5EBDD] hover:brightness-105 disabled:opacity-75 transition cursor-pointer inline-flex items-center gap-2"
            >
              <Gift size={18} />
              {spinning ? 'Spinning...' : 'SPIN NOW'}
            </button>
            <p className="text-[12.5px] text-[#6A5248]">
              Controlled reward system · 1 spin per shopper every 24 hours
            </p>
          </div>
        ) : (
          <div className="pt-1 space-y-3 animate-fade-in">
            <div className="rounded-2xl bg-[#F5EBDD] border border-[#C98278]/50 p-4 max-w-md mx-auto md:mx-0 text-left space-y-2">
              <p className="text-[12px] font-semibold tracking-[0.1em] uppercase text-[#A95F59]">
                Your Unlocked Reward
              </p>
              <p className="font-serif text-[25px] font-semibold text-[#362620] leading-tight">
                {claim.reward.label}
              </p>
              <p className="text-[13.5px] text-[#6A5248]">{claim.reward.description}</p>

              <div className="flex items-center justify-between gap-2 pt-2 border-t hairline-rose">
                <code className="px-3 py-1.5 rounded-lg bg-[#E8D9C5] text-[#362620] text-[15px] font-bold tracking-[0.1em]">
                  {claim.reward.code}
                </code>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-1.5 rounded-lg border hairline-rose text-[13px] font-medium text-[#49362E] hover:bg-[#E8D9C5] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyCoupon(claim.reward.code, claim.reward)}
                    className="gloss-peach px-3.5 py-1.5 rounded-lg text-[13px] font-semibold text-[#F5EBDD] cursor-pointer"
                  >
                    Apply at Checkout
                  </button>
                </div>
              </div>
            </div>
            <p className="text-[12.5px] text-[#6A5248]">
              Next spin available in approximately {remainingHours} hour{remainingHours === 1 ? '' : 's'}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

interface SpinSectionProps {
  userId?: string | null;
  onApplyCoupon: (code: string, reward: SpinReward) => void;
}

/** Inline luxury Spin the Wheel section positioned neatly above the footer & floating nav clearance */
export const SpinTheWheelSection: React.FC<SpinSectionProps> = ({ userId, onApplyCoupon }) => (
  <section
    id="spin-the-wheel"
    aria-label="Spin the Wheel promotional rewards"
    className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12"
  >
    <div className="cream-surface border border-[#C98278]/40 rounded-[28px] p-6 sm:p-9 lg:p-10">
      <SpinWheelCore userId={userId} onApplyCoupon={onApplyCoupon} />
    </div>
  </section>
);

interface SpinModalProps {
  open: boolean;
  onClose: () => void;
  userId?: string | null;
  onApplyCoupon: (code: string, reward: SpinReward) => void;
}

/** Controlled Spin the Wheel modal opened from the integrated navigation bar item */
export const SpinTheWheelModal: React.FC<SpinModalProps> = ({
  open,
  onClose,
  userId,
  onApplyCoupon,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#32231D]/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[#E8D9C5] border border-[#C98278]/50 rounded-[28px] p-6 animate-fade-in shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Spin the Wheel"
          className="absolute top-4 right-4 p-2 rounded-full text-[#49362E] hover:bg-[#C98278]/20 cursor-pointer"
        >
          <X size={20} />
        </button>
        <SpinWheelCore
          userId={userId}
          compact
          onApplyCoupon={(code, reward) => {
            onApplyCoupon(code, reward);
            onClose();
          }}
        />
      </div>
    </div>
  );
};
