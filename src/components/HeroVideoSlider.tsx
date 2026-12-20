import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HeroSlide } from '../types';
import { SafeImage } from './SafeImage';

interface HeroVideoSliderProps {
  slides: HeroSlide[];
  onExplore: (targetCategory: string) => void;
}

/**
 * 16:9 compact luxury hero video showcase (30–40% shorter than tall banner).
 * Sequences uploaded videos smoothly for ~4.8 seconds each with cinematic crossfade,
 * keeping playback clean before any end-frame transitions.
 */
export const HeroVideoSlider: React.FC<HeroVideoSliderProps> = ({ slides, onExplore }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const safeSlides = slides.length > 0 ? slides : [];

  useEffect(() => {
    if (safeSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeSlides.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [safeSlides.length]);

  useEffect(() => {
    safeSlides.forEach((slide, idx) => {
      const el = videoRefs.current[slide.id];
      if (!el) return;
      if (idx === activeIndex) {
        try {
          el.currentTime = 0;
          const playPromise = el.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {});
          }
        } catch {
          // ignore autoplay rejections
        }
      }
    });
  }, [activeIndex, safeSlides]);

  if (safeSlides.length === 0) return null;

  const active = safeSlides[activeIndex];

  return (
    <section
      aria-label="Featured campaign"
      className="relative w-full overflow-hidden bg-[#32231D] aspect-[16/9] max-h-[62vh] min-h-[240px]"
    >
      {safeSlides.map((slide, idx) => {
        const isCurrent = idx === activeIndex;
        const shouldMountVideo =
          slide.mediaType === 'video' &&
          slide.mediaUrl &&
          !failedVideos[slide.id] &&
          (idx === 0 || isCurrent || idx === (activeIndex + 1) % safeSlides.length);

        return (
          <div
            key={slide.id}
            aria-hidden={!isCurrent}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {shouldMountVideo ? (
              <video
                ref={(node) => {
                  videoRefs.current[slide.id] = node;
                }}
                src={slide.mediaUrl}
                poster={slide.posterUrl}
                autoPlay
                muted
                loop
                playsInline
                preload={idx === 0 ? 'metadata' : 'none'}
                onError={() => setFailedVideos((prev) => ({ ...prev, [slide.id]: true }))}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <SafeImage
                src={slide.posterUrl || slide.mediaUrl}
                alt={slide.title}
                loading={idx === 0 ? 'eager' : 'lazy'}
                fetchPriority={idx === 0 ? 'high' : 'auto'}
                className="w-full h-full object-cover object-top"
              />
            )}

            {/* Subtle champagne-brown editorial scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#241612]/80 via-[#241612]/24 to-[#241612]/10" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#241612]/62 via-[#241612]/20 to-transparent" />
          </div>
        );
      })}

      {/* Focal campaign copy */}
      <div className="relative z-20 h-full max-w-[1320px] mx-auto px-4 sm:px-8 lg:px-10 flex flex-col justify-end pb-7 sm:pb-12">
        <div className="max-w-xl animate-fade-in" key={active.id}>
          <p className="text-[11px] sm:text-[13px] tracking-[0.16em] text-[#E8D9C5] font-medium mb-1.5 sm:mb-2 uppercase">
            Amulya Clothing
          </p>
          <h1 className="font-serif text-[26px] sm:text-[42px] lg:text-[54px] leading-[1.06] font-medium text-[#F5EBDD] mb-2 sm:mb-3">
            {active.title}
          </h1>
          <p className="hidden sm:block text-[15px] lg:text-[17px] text-[#F5EBDD]/90 leading-relaxed mb-5 max-w-lg">
            {active.subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onExplore(active.targetCategory || 'All')}
              className="gloss-peach px-5 py-2.5 sm:px-7 sm:py-3 rounded-xl text-[13px] sm:text-[15px] font-semibold text-[#F5EBDD] tracking-[0.03em] hover:brightness-105 transition cursor-pointer whitespace-nowrap"
            >
              {active.ctaLabel || 'Explore Collection'}
            </button>
          </div>
        </div>

        {/* Slide navigation controls */}
        {safeSlides.length > 1 && (
          <div className="absolute right-4 sm:right-8 lg:right-10 bottom-7 sm:bottom-12 flex items-center gap-2 sm:gap-3 z-30">
            <div className="hidden sm:flex items-center gap-2 mr-1">
              {safeSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex ? 'w-8 bg-[#D9C3A2]' : 'w-2 bg-[#F5EBDD]/45 hover:bg-[#F5EBDD]/75'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev - 1 + safeSlides.length) % safeSlides.length)}
              aria-label="Previous slide"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#32231D]/55 backdrop-blur-sm border border-[#F5EBDD]/30 text-[#F5EBDD] flex items-center justify-center hover:bg-[#32231D]/80 transition cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % safeSlides.length)}
              aria-label="Next slide"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#32231D]/55 backdrop-blur-sm border border-[#F5EBDD]/30 text-[#F5EBDD] flex items-center justify-center hover:bg-[#32231D]/80 transition cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
