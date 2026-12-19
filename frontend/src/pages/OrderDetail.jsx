import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { checkout, orders, payments } from "../api/service.js";
import { rupiah } from "../utils/format.js";

export default function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    orders.getDetail(id)
      .then((result) => { if (active) setOrder(result.order || result); })
      .catch((cause) => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [id]);

  async function pay() {
    setBusy(true);
    setError("");
    try {
      const result = await payments.create({
        id_sale: order.id_sale,
        metode_pembayaran: order.pembayaran.metode_pembayaran,
      });
      if (!result.payment_action?.redirect_url) throw new Error("Provider tidak memberikan tautan pembayaran.");
      window.location.assign(result.payment_action.redirect_url);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      const result = await checkout.cancel(order.id_sale);
      setOrder(result.order);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap">
      <header className="pagehead">
        <p className="eyebrow">Rincian pembelian</p>
        <h1>Detail pesanan.</h1>
      </header>
      {location.state?.notice && <p className="hint" role="status">{location.state.notice}</p>}
      {error && <p className="form__error" role="alert">{error}</p>}
      {!order ? <p className="muted">{error ? "Pesanan tidak dapat dimuat." : "Memuat detail pesanan…"}</p> : (
        <div className="grid">
          <section className="card">
            <div className="summary__row"><strong>{order.kode_transaksi}</strong><span className="badge">{order.status_pesanan}</span></div>
            <p className="small muted">{new Date(order.tanggal_transaksi).toLocaleString("id-ID")}</p>
            {order.items.map((item) => (
              <div className="summary__row" key={item.id_detail}>
                <span>{item.nama_produk} · {item.nama_varian} × {item.jumlah}</span>
                <strong>{rupiah(item.subtotal)}</strong>
              </div>
            ))}
            <hr />
            <div className="summary__row"><span>Subtotal</span><span>{rupiah(order.subtotal)}</span></div>
            <div className="summary__row"><strong>Total</strong><strong>{rupiah(order.total_harga)}</strong></div>
          </section>

          <section className="card">
            <h2>Pengiriman & pembayaran</h2>
            <p><strong>{order.alamat_pengiriman.nama_penerima}</strong> · {order.alamat_pengiriman.no_telepon}</p>
            <p className="muted">{order.alamat_pengiriman.alamat_lengkap}</p>
            {order.catatan_pesanan && <p>Catatan: {order.catatan_pesanan}</p>}
            <p>Metode: {order.pembayaran.metode_pembayaran.toUpperCase()}</p>
            <p>Status pembayaran: {order.pembayaran.status_pembayaran}</p>
            {order.status_transaksi === "pending" && (
              <div className="form__row">
                {["qris", "transfer"].includes(order.pembayaran.metode_pembayaran)
                  && <button className="btn" onClick={pay} disabled={busy}>{busy ? "Memproses…" : "Lanjutkan pembayaran"}</button>}
                <button className="btn btn--outline" onClick={cancel} disabled={busy}>Batalkan pesanan</button>
              </div>
            )}
          </section>
          <Link className="btn btn--outline btn--sm" to="/pesanan">Kembali ke riwayat</Link>
        </div>
      )}
    </div>
  );
}
