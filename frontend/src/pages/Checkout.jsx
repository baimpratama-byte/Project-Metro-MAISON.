import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { checkout, payments } from "../api/service.js";
import { rupiah } from "../utils/format.js";

export default function Checkout() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [addressId, setAddressId] = useState("");
  const [method, setMethod] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    checkout.getSummary()
      .then((result) => {
        if (!active) return;
        setSummary(result);
        const address = result.addresses.find((item) => item.is_default) || result.addresses[0];
        setAddressId(address ? String(address.id_address) : "");
        setMethod(result.metode_pembayaran[0] || "");
      })
      .catch((cause) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await checkout.create({
        id_address: addressId,
        metode_pembayaran: method,
        catatan_pesanan: note,
      });
      const idSale = created.order.id_sale;
      if (method === "qris" || method === "transfer") {
        try {
          const payment = await payments.create({ id_sale: idSale, metode_pembayaran: method });
          if (payment.payment_action?.redirect_url) {
            window.location.assign(payment.payment_action.redirect_url);
            return;
          }
        } catch (paymentError) {
          navigate(`/pesanan/${idSale}`, {
            replace: true,
            state: { notice: `Pesanan tersimpan, tetapi instruksi pembayaran gagal dibuat: ${paymentError.message}` },
          });
          return;
        }
      }
      navigate(`/pesanan/${idSale}`, {
        replace: true,
        state: { notice: "Pesanan dibuat. Status pembayaran dapat dilihat di detail pesanan." },
      });
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="wrap"><p className="muted">Memuat ringkasan checkout…</p></div>;

  return (
    <div className="wrap">
      <header className="pagehead">
        <p className="eyebrow">Konfirmasi pesanan</p>
        <h1>Checkout.</h1>
      </header>
      {error && <p className="form__error" role="alert">{error}</p>}
      {!summary ? <p className="muted">Ringkasan checkout tidak dapat dimuat.</p> : (
        <form className="checkout card form" onSubmit={submit}>
          <section>
            <h2>Alamat pengiriman</h2>
            {summary.addresses.length === 0 ? (
              <p className="muted">Tambahkan alamat sebelum checkout. <Link className="link" to="/profil">Kelola profil dan alamat</Link></p>
            ) : summary.addresses.map((address) => (
              <label className="check" key={address.id_address}>
                <input type="radio" name="address" value={address.id_address} checked={addressId === String(address.id_address)} onChange={(event) => setAddressId(event.target.value)} />
                <span><strong>{address.nama_penerima}</strong>{address.is_default ? " · Utama" : ""}<br />{address.no_telepon}<br />{address.alamat_lengkap}, {address.kecamatan}, {address.kota}, {address.provinsi} {address.kode_pos}</span>
              </label>
            ))}
          </section>

          <section>
            <h2>Metode pembayaran</h2>
            {summary.metode_pembayaran.map((paymentMethod) => (
              <label className="check" key={paymentMethod}>
                <input type="radio" name="payment" value={paymentMethod} checked={method === paymentMethod} onChange={(event) => setMethod(event.target.value)} />
                {paymentMethod.toUpperCase()}
              </label>
            ))}
          </section>

          <label>Catatan pesanan<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} /></label>
          <div className="summary__row"><strong>Total</strong><strong>{rupiah(summary.totals.total)}</strong></div>
          <button className="btn" disabled={saving || !summary.dapat_checkout || !addressId || !method}>
            {saving ? "Memproses pesanan…" : "Buat pesanan"}
          </button>
          <p className="small muted">Harga dan stok diverifikasi ulang oleh server saat pesanan dibuat.</p>
        </form>
      )}
    </div>
  );
}
