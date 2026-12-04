"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PublicDealBanner } from "@/lib/deals";

const ROTATION_DELAY = 5_000;
const TRANSITION_MS = 700;

// Hero banners live inside this repo (public/hero and public/hero-original),
// so the slider does not depend on any outside image host.
function localHero(url: string) {
  return url.includes("/hero/") ? `/hero/${url.split("/").pop()}` : url;
}
function localHeroOriginal(url: string) {
  return url.includes("/hero/") ? `/hero-original/${url.split("/").pop()}` : url;
}
function subscribeToMotion(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export function DealsSlider({ deals }: { deals: PublicDealBanner[] }) {
  const [current, setCurrent] = useState(0);
  const [instant, setInstant] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const reducedMotion = useSyncExternalStore(subscribeToMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
  const rotating = !reducedMotion && !hovered && !focused;
  const total = deals.length;
  // Circular loop: render a clone of the first slide after the last one, so
  // the auto-advance always moves forward. When the clone is reached, jump
  // back to the real first slide with no transition (invisible, same image).
  // Without the clone the wrap slides backwards, which reads as a reverse.
  const renderDeals = total > 1 ? [...deals, deals[0]] : deals;
  const active = total === 0 ? 0 : current % total;

  useEffect(() => {
    if (total < 2 || !rotating) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setCurrent(index => index + 1);
    }, ROTATION_DELAY);
    return () => window.clearInterval(timer);
  }, [total, rotating]);

  // After the transition onto the clone finishes, jump back to slide 0
  // instantly (no transition), so the loop is seamless and always forward.
  useEffect(() => {
    if (current !== total || total < 2) return;
    const timer = window.setTimeout(() => {
      setInstant(true);
      setCurrent(0);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setInstant(false));
      });
    }, TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [current, total]);

  function select(index: number) {
    const target = ((index % total) + total) % total;
    // Jumping from the clone to slide 0 is the same image; do it instantly.
    if (current === total && target === 0) {
      setInstant(true);
      setCurrent(0);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setInstant(false));
      });
      return;
    }
    setCurrent(target);
  }
  function goNext() {
    if (active === total - 1) {
      setCurrent(total);
    } else {
      setCurrent(active + 1);
    }
  }
  function goPrev() {
    if (active === 0) {
      setCurrent(total - 1);
    } else {
      setCurrent(active - 1);
    }
  }
  if (!deals.length) return null;

  const slideTransition = instant
    ? "transition-none"
    : "transition-transform duration-700 ease-out motion-reduce:transition-none";

  return (
    <section className="relative w-full border-b border-line bg-canvas overflow-hidden" aria-label="Featured offers">
      <div className="mx-auto w-full max-w-[1920px] px-2.5 pt-2 sm:px-0 sm:pt-0">
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Current deals"
          className="deals-slider-viewport relative isolate w-full overflow-hidden rounded-xl md:rounded-none bg-white dark:bg-surface shadow-xs animate-scale-enter"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) goNext();
            else goPrev();
          }
        }}
      >
        {renderDeals.map((deal, index) => (
          <Link
            key={index === total ? `${deal.id}-clone` : deal.id}
            href={deal.linkUrl}
            aria-hidden={index !== current}
            tabIndex={index === current ? 0 : -1}
            className={`absolute inset-0 block size-full ${slideTransition} ${
              index === current
                ? "z-10 translate-x-0"
                : index > current
                ? "pointer-events-none translate-x-full"
                : "pointer-events-none -translate-x-full"
            }`}
          >
            <div className="relative size-full overflow-hidden bg-white dark:bg-surface">
              {/* Mobile banner image */}
              <div className="relative size-full block md:hidden">
                <Image
                  src={localHeroOriginal(deal.mobileImageUrl || deal.imageUrl)}
                  alt={deal.alt}
                  fill
                  priority={index === 0}
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "low"}
                  unoptimized
                  sizes="100vw"
                  className="size-full object-cover object-center"
                />
              </div>

              {/* Desktop banner image (all banners are 1920x480, so they fill the box with object-cover) */}
              <div className="relative size-full hidden md:block">
                <Image
                  src={localHero(deal.imageUrl)}
                  alt={deal.alt}
                  fill
                  priority={index === 0}
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "low"}
                  unoptimized
                  sizes="(min-width: 768px) 100vw, 1920px"
                  className="size-full object-cover object-center"
                />
              </div>
            </div>
            <span className="sr-only">{deal.title}</span>
          </Link>
        ))}

        {/* Floating Overlay Controls (chevrons only; dots moved below the banner so they never cover banner text) */}
        {deals.length > 1 && (
          <>
            {/* Metro-style direct white Chevrons matching Metro.pk */}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goPrev();
              }}
              aria-label="Previous offer"
              className="absolute left-1 sm:left-4 top-1/2 z-20 -translate-y-1/2 p-1.5 sm:p-2 text-white/90 hover:text-white hover:scale-110 active:scale-95 transition-all drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] focus:outline-none"
            >
              <ChevronLeft className="size-7 sm:size-11" strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goNext();
              }}
              aria-label="Next offer"
              className="absolute right-1 sm:right-4 top-1/2 z-20 -translate-y-1/2 p-1.5 sm:p-2 text-white/90 hover:text-white hover:scale-110 active:scale-95 transition-all drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] focus:outline-none"
            >
              <ChevronRight className="size-7 sm:size-11" strokeWidth={2.5} />
            </button>
          </>
        )}
      </div>
      {/* Pagination dots below the banner (never covering banner text) */}
      {deals.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5" aria-label="Offer controls">
          {deals.map((deal, index) => (
            <button
              key={deal.id}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                select(index);
              }}
              aria-label={`Show ${deal.title}`}
              aria-current={index === active ? "true" : undefined}
              className="p-0.5 focus-ring rounded-full"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  index === active ? "w-5 bg-neutral-800" : "w-1.5 bg-neutral-300 hover:bg-neutral-500"
                }`}
              />
            </button>
          ))}
        </div>
      )}
      </div>
    </section>
  );
}
