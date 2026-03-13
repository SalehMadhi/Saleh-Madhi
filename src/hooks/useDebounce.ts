/**
 * useDebounce — delays updating a value until the caller stops
 * changing it for `delay` ms.  Used to debounce search input so
 * we don't filter / fetch on every keystroke.
 */

import { useState, useEffect } from 'react';

export function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
