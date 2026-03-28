/**
 * useCart — Simple localStorage-backed cart hook
 * Stores plan_id so cart persists across pages and refreshes.
 */
import { useState, useEffect, useCallback } from 'react';

const CART_KEY = 'supreme_cart_plan_id';

// Global listeners for cross-component reactivity
const cartListeners = new Set<() => void>();
function notifyCart() { cartListeners.forEach(fn => fn()); }

export function useCart() {
  const read = () => {
    try { return localStorage.getItem(CART_KEY) || null; } catch { return null; }
  };

  const [planId, setPlanId] = useState<string | null>(read);

  // Listen for changes from other components
  useEffect(() => {
    const sync = () => setPlanId(read());
    cartListeners.add(sync);
    return () => { cartListeners.delete(sync); };
  }, []);

  const addToCart = useCallback((id: string) => {
    try { localStorage.setItem(CART_KEY, id); } catch {}
    setPlanId(id);
    notifyCart();
  }, []);

  const clearCart = useCallback(() => {
    try { localStorage.removeItem(CART_KEY); } catch {}
    setPlanId(null);
    notifyCart();
  }, []);

  return { planId, addToCart, clearCart, hasItem: !!planId };
}
