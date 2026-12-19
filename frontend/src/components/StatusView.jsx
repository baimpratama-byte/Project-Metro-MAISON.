import { Link } from "react-router-dom";

// menangani kondisi loading, error, dan empty. Kalau berhasil tampilkan children
export default function StatusView({ status, error, onRetry, empty, children }) {
  if (status === "loading")
    return (
      <div className="status" role="status" aria-live="polite">
        <div className="spinner" />
        <p>Memuat menu…</p>
      </div>
    );
  if (status === "error")
    return (
      <div className="status status--box" role="alert">
        <h3>Gagal memuat data</h3>
        <p>{error}</p>
        {onRetry && <button className="btn" onClick={onRetry}>Coba lagi</button>}
      </div>
    );
  if (status === "empty")
    return (
      <div className="status status--box">
        <h3>{empty?.title || "Data tidak ditemukan"}</h3>
        {empty?.text && <p>{empty.text}</p>}
        {empty?.to && <Link className="btn" to={empty.to}>{empty.action}</Link>}
      </div>
    );
  return children;
}
