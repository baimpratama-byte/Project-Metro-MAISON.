import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import StatusView from "../components/StatusView.jsx";
import ProductCard from "../components/ProductCard.jsx";
import ProductImage from "../components/ProductImage.jsx";
import { useShop } from "../context/ShopContext.jsx";
import { useAuth, useRequireAuth } from "../context/AuthContext.jsx";
import { buildWhatsAppOrderMessage } from "../api/service.js";
import { rupiah, whatsappLink } from "../utils/format.js";
import { sizePrice } from "../data/products.js";

function Similar({ id }) {
  const { status, data, error, retry } = useFetch(`/products?exclude=${id}&sort=terlaris&limit=4`, { isEmpty: (d) => !d?.data?.length });
  return (
    <section className="section">
      <p className="eyebrow">Mungkin kamu juga suka</p>
      <h2>Menu Serupa</h2>
      <StatusView status={status} error={error} onRetry={retry} empty={{ title: "Belum ada menu serupa" }}>
        <div className="grid grid--4">{data?.data.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </StatusView>
    </section>
  );
}

export default function Detail() {
  const { id } = useParams();
  const { status, data: p, error, retry } = useFetch(`/products/${id}`);
  const { favorites, addToCart, toggleFavorite } = useShop();
  const requireAuth = useRequireAuth();
  const { user } = useAuth();
  const [size, setSize] = useState("Regular");
  const [qty, setQty] = useState(1);
  const [active, setActive] = useState(0);
  const [adding, setAdding] = useState(false);

  useEffect(() => { setSize("Regular"); setQty(1); setActive(0); }, [id]);
  useEffect(() => {
    if (p?.sizes?.length) setSize((p.sizes.find((variant) => variant.available) || p.sizes[0]).label);
  }, [p?.id, p?.sizes]);

  const fav = p && favorites.includes(p.id);
  const wa = p && whatsappLink(
    buildWhatsAppOrderMessage(
      {
        items: [{ nama_produk: p.name, nama_varian: size, jumlah: qty, harga: sizePrice(p, size) }],
        total: sizePrice(p, size) * qty,
      },
      { nama: user?.name, totalLabel: "Estimasi total" }
    )
  );

  async function add() {
    if (!requireAuth()) return;
    setAdding(true);
    await addToCart(p, size, qty);
    setAdding(false);
  }

  return (
    <div className="wrap">
      <StatusView status={status} error={error} onRetry={retry}>
        {p && (
          <>
            <nav className="crumbs small muted"><Link to="/">Beranda</Link> / <Link to="/katalog">Katalog</Link> / <span>{p.name}</span></nav>
            <div className="detail">
              <div className="gallery">
                <ProductImage className="gallery__main" src={p.gallery[active]} alt={p.name} category={p.category} />
                <div className="gallery__thumbs">
                  {p.gallery.map((g, i) => (
                    <button key={g} className={i === active ? "is-on" : ""} onClick={() => setActive(i)} aria-label={`Foto ${i + 1}`}>
                      <ProductImage src={g} alt="" category={p.category} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="detail__info">
                <p className="eyebrow">{p.bestSeller ? "Best Seller · " : ""}{p.category}</p>
                <h1 className="h2">{p.name}</h1>
                <p className="price price--lg">{rupiah(sizePrice(p, size))}</p>
                <p className="muted">{p.desc}</p>

                <div className="opt">
                  <span className="opt__label">Pilih ukuran</span>
                  {p.sizes.map((s) => (
                    <label key={s.label} className="check">
                      <input type="radio" name="size" checked={size === s.label} disabled={!s.available} onChange={() => setSize(s.label)} />
                      {s.label}{s.extra ? ` (+${rupiah(s.extra)})` : ""}{!s.available ? " · Habis" : ""}
                    </label>
                  ))}
                </div>

                <div className="opt">
                  <span className="opt__label">Jumlah</span>
                  <div className="stepper">
                    <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Kurangi">−</button>
                    <span>{qty}</span>
                    <button onClick={() => setQty(qty + 1)} aria-label="Tambah">+</button>
                  </div>
                </div>

                <button className="btn btn--block" onClick={add} disabled={p.soldOut || adding}>
                  {p.soldOut ? "Stok habis" : adding ? "Menambahkan…" : "Tambah ke Keranjang"}
                </button>
                <button className="btn btn--outline btn--block" onClick={() => requireAuth() && toggleFavorite(p)}>
                  {fav ? "♥ Tersimpan di Favorit" : "♡ Simpan Favorit"}
                </button>
                {wa
                  ? <a className="btn btn--outline btn--block" href={wa} target="_blank" rel="noreferrer">Pesan via WhatsApp</a>
                  : <p className="small muted center">Nomor WhatsApp toko belum diatur.</p>}
              </div>
            </div>
            <Similar id={p.id} />
          </>
        )}
      </StatusView>
    </div>
  );
}
