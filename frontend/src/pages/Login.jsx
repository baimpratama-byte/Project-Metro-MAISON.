import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useShop } from "../context/ShopContext.jsx";
import { isMock } from "../api/client.js";

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const { showToast } = useShop();
  const navigate = useNavigate();
  const from = useLocation().state?.from || "/";
  const [form, setForm] = useState({ username: "", password: "", remember: false });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return <Navigate to={from} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!form.username.trim() || form.username.trim().length > 50) return setError("Username wajib diisi (maksimal 50 karakter).");
    if (!form.password) return setError("Kata sandi wajib diisi.");
    setLoading(true); setError("");
    try {
      await login(form.username.trim(), form.password, form.remember);
      navigate(from, { replace: true });
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <AuthLayout image={`${import.meta.env.BASE_URL}images/tiramisu-cup.jpg`}>
      <p className="eyebrow">Senang bertemu lagi</p>
      <h1>Selamat datang kembali.</h1>
      <p className="muted">Masuk untuk melanjutkan momen manismu.</p>
      <form onSubmit={submit} className="form" noValidate>
        <label>Username<input value={form.username} onChange={set("username")} placeholder="username" autoComplete="username" /></label>
        <label>Kata sandi<input type="password" value={form.password} onChange={set("password")} placeholder="••••••••" autoComplete="current-password" /></label>
        <div className="form__row">
          <label className="check"><input type="checkbox" checked={form.remember} onChange={set("remember")} /> Ingat saya</label>
          <button type="button" className="link" onClick={() => showToast({ title: "Segera hadir", detail: "Fitur reset kata sandi belum tersedia." })}>Lupa kata sandi?</button>
        </div>
        {error && <p className="form__error" role="alert">{error}</p>}
        <button className="btn btn--block" disabled={loading}>{loading ? "Memproses…" : "Masuk"}</button>
      </form>
      <p className="small">Belum punya akun? <Link className="link" to="/daftar" state={{ from }}>Daftar</Link></p>
      {isMock && <p className="hint">Mode demo sedang aktif.</p>}
    </AuthLayout>
  );
}
