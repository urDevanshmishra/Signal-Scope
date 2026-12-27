import { useCallback, useEffect, useState } from 'react';

function measureContentWidth(element: HTMLElement): number {
  const styles = window.getComputedStyle(element);
  const paddingLeft = Number.parseFloat(styles.paddingLeft) || 0;
  const paddingRight = Number.parseFloat(styles.paddingRight) || 0;
  const contentWidth = element.clientWidth - paddingLeft - paddingRight;
  return Math.max(0, Math.floor(contentWidth));
}

/**
 * Observes a container element's inner content width in CSS pixels.
 * Uses a callback ref so conditionally mounted containers (e.g., workspace tabs)
 * reliably attach ResizeObserver on mount and clean up on unmount.
 * Rounds to whole pixels to prevent sub-pixel jitter and redundant re-renders.
 */
export function useResizeObserver<T extends HTMLElement = HTMLDivElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [width, setWidth] = useState<number>(0);

  const ref = useCallback((node: T | null) => {
    setElement(node);
  }, []);

  useEffect(() => {
    if (!element) {
      return;
    }

    const commitWidth = (rawWidth: number) => {
      const nextWidth = Number.isFinite(rawWidth) ? Math.max(0, Math.floor(rawWidth)) : 0;
      setWidth((prevWidth) => (prevWidth === nextWidth ? prevWidth : nextWidth));
    };

    // Initial synchronous measurement when the container enters the DOM.
    commitWidth(measureContentWidth(element));

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        commitWidth(entry.contentRect.width);
      });

      observer.observe(element);

      return () => {
        observer.disconnect();
      };
    }

    const handleWindowResize = () => {
      commitWidth(measureContentWidth(element));
    };

    window.addEventListener('resize', handleWindowResize);
    return () => {
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [element]);

  return { ref, width };
}
