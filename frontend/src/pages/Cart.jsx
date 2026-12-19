import { Link } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import StatusView from "../components/StatusView.jsx";
import ProductImage from "../components/ProductImage.jsx";
import { useShop } from "../context/ShopContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { buildWhatsAppOrderMessage } from "../api/service.js";
import { rupiah, whatsappLink } from "../utils/format.js";

export default function Cart() {
  const { cart, status: shopStatus, reload, updateQty, removeItem } = useShop();
  const { user } = useAuth();
  const catalog = useFetch("/products");

  let status = catalog.status, error = catalog.error, retry = catalog.retry;
  if (shopStatus === "loading") status = "loading";
  else if (shopStatus === "error") { status = "error"; error = "Gagal memuat keranjangmu."; retry = reload; }
  else if (status === "success" && cart.length === 0) status = "empty";

  const byId = Object.fromEntries((catalog.data?.data || []).map((p) => [p.id, p]));
  const lines = cart.map((item) => ({
    ...item,
    product: byId[item.productId] || {
      id: item.productId,
      name: item.productName || `Produk ${item.productId}`,
      category: item.category || "",
      image: item.image,
    },
  }));
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.subtotal, 0);
  const wa = whatsappLink(
    buildWhatsAppOrderMessage(
      {
        items: lines.map((l) => ({
          nama_produk: l.product.name, nama_varian: l.size, jumlah: l.qty, harga: l.price, subtotal: l.subtotal,
        })),
        total,
      },
      { nama: user?.name, totalLabel: "Estimasi total" }
    )
  );

  return (
    <div className="wrap">
      <header className="pagehead">
        <p className="eyebrow">Tinggal selangkah lagi</p>
        <h1>Keranjang manismu.</h1>
        <p className="muted">Periksa pilihanmu, lalu lanjutkan ke checkout.</p>
      </header>

      <StatusView status={status} error={error} onRetry={retry}
        empty={{ title: "Keranjangmu masih kosong", text: "Yuk, pilih menu favoritmu dulu.", to: "/katalog", action: "Lihat menu" }}>
        <div className="cart">
          <div className="cart__list">
            {lines.map((l) => (
              <article key={l.id} className="card cartitem">
                <ProductImage src={l.product.image} alt={l.product.name} category={l.product.category} />
                <div className="cartitem__info">
                  <h3>{l.product.name}</h3>
                  <p className="small muted">Ukuran: {l.size}</p>
                  <p className="price">{rupiah(l.price)}</p>
                  <div className="stepper">
                    <button onClick={() => updateQty(l.id, l.qty - 1)} disabled={l.qty <= 1} aria-label="Kurangi">−</button>
                    <span>{l.qty}</span>
                    <button onClick={() => updateQty(l.id, l.qty + 1)} aria-label="Tambah">+</button>
                  </div>
                </div>
                <button className="btn btn--outline btn--sm" onClick={() => removeItem(l.id)}>Hapus</button>
              </article>
            ))}
            <Link className="btn btn--outline btn--sm" to="/katalog">Lanjut pilih menu</Link>
          </div>

          <aside className="summary">
            <h3>Ringkasan pesanan</h3>
            <div className="summary__row"><span>Subtotal ({itemCount} item)</span><span>{rupiah(total)}</span></div>
            <div className="summary__row"><strong>Estimasi total</strong><strong>{rupiah(total)}</strong></div>
            <p className="small muted">Harga dan ketersediaan akan diverifikasi kembali oleh server.</p>
            <Link className="btn btn--block" to="/checkout">Lanjut checkout</Link>
            {wa && <a className="btn btn--outline btn--block" href={wa} target="_blank" rel="noreferrer">Tanya melalui WhatsApp</a>}
          </aside>
        </div>
      </StatusView>
    </div>
  );
}
