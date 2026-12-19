import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="wrap status">
      <h1>404</h1>
      <p className="muted">Halaman yang kamu cari tidak ditemukan.</p>
      <Link className="btn" to="/">Kembali ke Beranda</Link>
    </div>
  );
}
