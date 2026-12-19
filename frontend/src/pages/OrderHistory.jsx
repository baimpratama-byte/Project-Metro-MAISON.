import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { orders } from "../api/service.js";
import { rupiah } from "../utils/format.js";

export default function OrderHistory() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    orders.getHistory({ page: 1, limit: 20 })
      .then((response) => { if (active) setResult(response); })
      .catch((cause) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="wrap">
      <header className="pagehead">
        <p className="eyebrow">Pembelianmu</p>
        <h1>Riwayat pesanan.</h1>
      </header>
      {loading ? <p className="muted">Memuat riwayat pesanan…</p>
        : error ? <p className="form__error" role="alert">{error}</p>
          : result?.data.length === 0 ? <p className="muted">Belum ada pesanan.</p>
            : <div className="grid">
              {result?.data.map((order) => (
                <article className="card" key={order.id_sale}>
                  <div className="summary__row">
                    <strong>{order.kode_transaksi}</strong>
                    <span className="badge">{order.status_pesanan}</span>
                  </div>
                  <p className="small muted">{new Date(order.tanggal_transaksi).toLocaleString("id-ID")}</p>
                  <p>{order.items.map((item) => `${item.nama_produk} × ${item.jumlah}`).join(", ")}</p>
                  <div className="summary__row">
                    <span>Pembayaran: {order.pembayaran.status_pembayaran}</span>
                    <strong>{rupiah(order.total_harga)}</strong>
                  </div>
                  <Link className="btn btn--outline btn--sm" to={`/pesanan/${order.id_sale}`}>Lihat detail</Link>
                </article>
              ))}
            </div>}
    </div>
  );
}
