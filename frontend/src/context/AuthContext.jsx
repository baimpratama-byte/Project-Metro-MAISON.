import { createContext, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { request } from "../api/client.js";
import { customer } from "../api/service.js";

const AuthContext = createContext(null);
const KEY = "maison_auth";

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY)) || null; } catch { return null; }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(load);

  function persist(data, remember = true) {
    localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
    (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(data));
    setSession(data);
  }
  async function login(username, password, remember) {
    const data = await request("/auth/login", { method: "POST", body: { username, password } });
    persist({ token: data.token, user: data.user }, remember);
  }
  async function register(name, username, password) {
    const data = await request("/auth/register", { method: "POST", body: { name, username, password } });
    persist({ token: data.token, user: data.user }, true);
  }
  async function updateProfile(body) {
    const result = await customer.updateProfile(body);
    const remember = localStorage.getItem(KEY) !== null;
    persist({
      token: session.token,
      user: {
        id: result.user.id_user,
        name: result.user.nama_lengkap,
        username: result.user.username,
      },
    }, remember);
    return result.user;
  }
  function clearSession() {
    localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
    setSession(null);
  }
  async function logout() {
    try {
      await request("/auth/logout", { method: "POST" });
    } finally {
      clearSession();
    }
  }

  useEffect(() => {
    window.addEventListener("maison:auth-error", clearSession);
    return () => window.removeEventListener("maison:auth-error", clearSession);
  }, []);

  return (
    <AuthContext.Provider value={{ user: session?.user, token: session?.token, isAuthenticated: !!session?.token, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

// Dipakai untuk tombol yang butuh login seperti favorit dan keranjang. Kalau belum login pergi ke halaman masuk dulu
export function useRequireAuth() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (isAuthenticated) return true;
    navigate("/masuk", { state: { from: location.pathname + location.search } });
    return false;
  };
}
