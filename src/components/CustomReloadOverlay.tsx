'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface CustomReloadOverlayProps {
  isReloading: boolean;
  onTriggerReload: () => Promise<void>;
}

const PULL_THRESHOLD = 58;
const MAX_PULL = 86;

function isInsideBlockedTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('[role="dialog"], input, textarea, select, [data-no-pull-refresh="true"]')) {
    return true;
  }
  let el: HTMLElement | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollTop > 0) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * POBO Custom Reload Experience:
 * - Sweeping POBO Red top progress bar during soft/hard reloads
 * - Smooth Mobile Pull-to-Refresh gesture with Obsidian status pill
 */
export const CustomReloadOverlay: React.FC<CustomReloadOverlayProps> = ({
  isReloading,
  onTriggerReload,
}) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [browserUnloading, setBrowserUnloading] = useState(false);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullDistanceRef = useRef(0);

  useEffect(() => {
    const onBeforeUnload = () => setBrowserUnloading(true);
    const onPageShow = () => setBrowserUnloading(false);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (isReloading || e.touches.length !== 1) return;
      if (window.scrollY > 0 || isInsideBlockedTarget(e.target)) {
        startYRef.current = null;
        return;
      }
      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isReloading || startYRef.current === null || startXRef.current === null || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startYRef.current;
      const dx = Math.abs(e.touches[0].clientX - startXRef.current);

      if (dy <= 0 || window.scrollY > 0) {
        if (pullingRef.current) {
          pullingRef.current = false;
          pullDistanceRef.current = 0;
          setPullDistance(0);
        }
        return;
      }

      // Ignore horizontal swipes (carousels / tables)
      if (!pullingRef.current && dx > dy) {
        startYRef.current = null;
        return;
      }

      if (dy > 8) {
        pullingRef.current = true;
        const damped = Math.min(MAX_PULL, Math.round(dy * 0.45));
        pullDistanceRef.current = damped;
        setPullDistance(damped);
      }
    };

    const onTouchEnd = () => {
      if (pullingRef.current && pullDistanceRef.current >= PULL_THRESHOLD && !isReloading) {
        pullingRef.current = false;
        pullDistanceRef.current = 0;
        setPullDistance(0);
        void onTriggerReload();
      } else if (pullDistanceRef.current > 0) {
        pullingRef.current = false;
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
      startYRef.current = null;
      startXRef.current = null;
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [isReloading, onTriggerReload]);

  const active = isReloading || browserUnloading;
  const showPill = active || pullDistance > 10;
  const readyToRelease = pullDistance >= PULL_THRESHOLD;
  const rotation = active ? 0 : Math.min(360, Math.round((pullDistance / PULL_THRESHOLD) * 240));
  const translateY = active ? 16 : Math.max(-48, pullDistance - 44);

  return (
    <>
      {active && (
        <div
          aria-hidden="true"
          className="fixed top-0 inset-x-0 h-[3px] z-[80] overflow-hidden bg-[#0d0d0f]/40 pointer-events-none"
        >
          <div className="h-full bg-[var(--pobo-accent)] pobo-reload-bar-thumb" />
        </div>
      )}

      {showPill && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-0 left-1/2 z-[80] pointer-events-none transition-transform duration-150"
          style={{
            transform: `translate(-50%, ${translateY}px)`,
          }}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 bg-[#0d0d0f] text-white border border-[#2c2e38] shadow-2xl px-3.5 sm:px-4 py-2 max-w-[calc(100vw-24px)]">
            <span className="w-1.5 h-1.5 bg-[var(--pobo-accent)] shrink-0" aria-hidden="true" />
            <RefreshCw
              className={`w-3.5 h-3.5 text-white shrink-0 ${active ? 'animate-spin' : ''}`}
              strokeWidth={2}
              style={!active ? { transform: `rotate(${rotation}deg)` } : undefined}
            />
            <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.2em] whitespace-nowrap truncate">
              {active
                ? 'MENYEGARKAN DATA POBO...'
                : readyToRelease
                  ? 'LEPASKAN UNTUK RELOAD'
                  : 'TARIK UNTUK RELOAD'}
            </span>
          </div>
        </div>
      )}
    </>
  );
};
