/**
 * useVirtualGrid — lightweight virtual scrolling for CSS grid layouts.
 *
 * Instead of rendering every item in the list, we only render the rows
 * currently visible in the scroll container plus a configurable buffer.
 * A "ghost" spacer keeps the scrollbar at the correct total height so
 * the user experience is identical to a fully‑rendered list.
 *
 * No external library required — uses a simple onScroll handler.
 */

import { useState, useCallback, useMemo, useRef } from 'react';

export interface VirtualGridResult<T> {
  /** Only the items that should be rendered right now */
  visibleItems: T[];
  /** Total pixel height the container's inner div should have */
  totalHeight: number;
  /** Pixel offset (translateY) for the rendered slice */
  offsetY: number;
  /** Attach this to the scrollable container's onScroll */
  onScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  /** Ref callback — attach to the scroll container so we can read its height */
  containerRef: React.RefObject<HTMLDivElement>;
}

/**
 * @param items        Full array of items (already filtered / sorted).
 * @param columns      Number of columns in the grid.
 * @param rowHeight    Estimated height of one grid row in px (including gap).
 * @param buffer       Extra rows to render above & below the viewport.
 */
export function useVirtualGrid<T>(
  items: T[],
  columns: number,
  rowHeight: number,
  buffer: number = 4,
): VirtualGridResult<T> {
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null!);

  // Scroll handler — updates scrollTop state
  const onScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const result = useMemo(() => {
    const totalRows = Math.ceil(items.length / columns);
    const totalHeight = totalRows * rowHeight;

    // Container height — fallback to a sensible default
    const containerHeight = containerRef.current?.clientHeight ?? 800;

    // Calculate which rows are visible
    const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - buffer);
    const endRow = Math.min(
      totalRows,
      Math.ceil((scrollTop + containerHeight) / rowHeight) + buffer,
    );

    const startIndex = startRow * columns;
    const endIndex = Math.min(items.length, endRow * columns);

    const visibleItems = items.slice(startIndex, endIndex);
    const offsetY = startRow * rowHeight;

    return { visibleItems, totalHeight, offsetY };
  }, [items, columns, rowHeight, buffer, scrollTop]);

  return {
    ...result,
    onScroll,
    containerRef,
  };
}
