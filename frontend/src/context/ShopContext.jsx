import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { request } from "../api/client.js";
import { useAuth } from "./AuthContext.jsx";

const ShopContext = createContext(null);
const FAVORITES_KEY = "maison_favorites_";

function storedFavorites(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(`${FAVORITES_KEY}${userId}`) || "[]");
    return Array.isArray(saved) ? saved.map(Number).filter(Number.isSafeInteger) : [];
  } catch {
    return [];
  }
}

export function ShopProvider({ children }) {
  const { token, user } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [cart, setCart] = useState([]);
  const [status, setStatus] = useState("success"); 
  const [toast, setToast] = useState(null);
  const [tick, setTick] = useState(0);
  const timer = useRef();

  useEffect(() => {
    if (!token) { setFavorites([]); setCart([]); setStatus("success"); return; }
    setFavorites(storedFavorites(user?.id));
    let ignore = false;
    setStatus("loading");
    request("/cart", { token })
      .then((c) => { if (!ignore) { setCart(c.data); setStatus("success"); } })
      .catch(() => !ignore && setStatus("error"));
    return () => { ignore = true; };
  }, [token, user?.id, tick]);

  const showToast = useCallback((t) => {
    setToast(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  const hideToast = () => setToast(null);

  // kalau gagal tampilkan toast error
  async function run(fn) {
    try { return await fn(); } catch (err) {
      showToast({ type: "error", title: "Terjadi kesalahan", detail: err.message });
      return false;
    }
  }

  const toggleFavorite = (product) => run(async () => {
    const has = favorites.includes(product.id);
    const updated = has
      ? favorites.filter((id) => id !== product.id)
      : [...favorites, product.id];
    localStorage.setItem(`${FAVORITES_KEY}${user.id}`, JSON.stringify(updated));
    setFavorites(updated);
    showToast({ title: has ? "Dihapus dari favorit" : "Disimpan ke favorit", detail: product.name });
    return true;
  });

  const addToCart = (product, size, qty) => run(async () => {
    const res = await request("/cart", { method: "POST", token, body: { productId: product.id, size, qty } });
    setCart(res.data);
    showToast({ title: "Berhasil ditambahkan", detail: `${product.name} · ${size} · ${qty} item`, cart: true });
    return true;
  });

  const updateQty = (id, qty) => run(async () => {
    const res = await request(`/cart/${id}`, { method: "PATCH", token, body: { qty } });
    setCart(res.data);
  });

  const removeItem = (id) => run(async () => {
    const res = await request(`/cart/${id}`, { method: "DELETE", token });
    setCart(res.data);
  });

  return (
    <ShopContext.Provider value={{ favorites, cart, status, reload: () => setTick((t) => t + 1), toast, hideToast, showToast, toggleFavorite, addToCart, updateQty, removeItem }}>
      {children}
    </ShopContext.Provider>
  );
}

export const useShop = () => useContext(ShopContext);
