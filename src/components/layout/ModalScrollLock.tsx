'use client';

import { useEffect } from 'react';

/**
 * Globally locks background document scrolling whenever any modal/dialog/drawer
 * backdrop (`.fixed.inset-0` or `[role="dialog"]`) is mounted in Member or Admin views.
 * Prevents background scroll-chaining without modifying individual page scroll positions.
 */
export function ModalScrollLock() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const root = document.documentElement;
    const body = document.body;

    const hasBlockingOverlay = (): boolean => {
      const candidates = document.querySelectorAll<HTMLElement>('.fixed.inset-0, [role="dialog"]');
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
          continue;
        }
        // Confirm it is an actual fixed modal/backdrop overlay rather than an inert wrapper
        if (style.position === 'fixed') {
          return true;
        }
      }
      return false;
    };

    const syncScrollLock = () => {
      const open = hasBlockingOverlay();
      const currentlyLocked = root.getAttribute('data-modal-open') === 'true';

      if (open && !currentlyLocked) {
        const scrollbarGap = window.innerWidth - root.clientWidth;
        root.setAttribute('data-modal-open', 'true');
        if (scrollbarGap > 0) {
          body.style.paddingRight = `${scrollbarGap}px`;
        }
      } else if (!open && currentlyLocked) {
        root.removeAttribute('data-modal-open');
        body.style.paddingRight = '';
      }
    };

    syncScrollLock();

    const observer = new MutationObserver(() => {
      syncScrollLock();
    });

    observer.observe(body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });

    return () => {
      observer.disconnect();
      root.removeAttribute('data-modal-open');
      body.style.paddingRight = '';
    };
  }, []);

  return null;
}
