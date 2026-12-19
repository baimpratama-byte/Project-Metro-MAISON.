import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from || "/";
  const [f, setF] = useState({ name: "", username: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return <Navigate to={from} replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim()) return setError("Nama lengkap wajib diisi.");
    if (!f.username.trim() || f.username.trim().length > 50) return setError("Username wajib diisi (maksimal 50 karakter).");
    if (f.password.length < 8) return setError("Kata sandi minimal 8 karakter.");
    if (f.password !== f.confirm) return setError("Konfirmasi kata sandi tidak sama.");
    setLoading(true); setError("");
    try {
      await register(f.name.trim(), f.username.trim(), f.password);
      navigate(from, { replace: true });
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <AuthLayout image={`${import.meta.env.BASE_URL}images/croissant-almond.jpg`}>
      <p className="eyebrow">Mulai cerita manismu</p>
      <h1 className="h2">Buat akun baru</h1>
      <p className="muted">Simpan menu kesukaan dan pesan lebih mudah.</p>
      <form onSubmit={submit} className="form" noValidate>
        <label>Nama lengkap<input value={f.name} onChange={set("name")} placeholder="Nama lengkap kamu" autoComplete="name" /></label>
        <label>Username<input value={f.username} onChange={set("username")} placeholder="username" autoComplete="username" /></label>
        <label>Kata sandi<input type="password" value={f.password} onChange={set("password")} placeholder="••••••••" autoComplete="new-password" /></label>
        <label>Konfirmasi kata sandi<input type="password" value={f.confirm} onChange={set("confirm")} placeholder="Ulangi kata sandi" autoComplete="new-password" /></label>
        <p className="hint">Gunakan minimal 8 karakter.</p>
        {error && <p className="form__error" role="alert">{error}</p>}
        <button className="btn btn--block" disabled={loading}>{loading ? "Memproses…" : "Daftar"}</button>
      </form>
      <p className="small">Sudah punya akun? <Link className="link" to="/masuk" state={{ from }}>Masuk</Link></p>
    </AuthLayout>
  );
}
