import useFetch from "../hooks/useFetch.js";
import StatusView from "../components/StatusView.jsx";
import ProductCard from "../components/ProductCard.jsx";
import { useShop } from "../context/ShopContext.jsx";

export default function Favorites() {
  const { favorites, status: shopStatus, reload } = useShop();
  const catalog = useFetch("/products");

  let status = catalog.status, error = catalog.error, retry = catalog.retry;
  if (shopStatus === "loading") status = "loading";
  else if (shopStatus === "error") { status = "error"; error = "Gagal memuat favoritmu."; retry = reload; }
  else if (status === "success" && favorites.length === 0) status = "empty";

  const items = (catalog.data?.data || []).filter((p) => favorites.includes(p.id));

  return (
    <div className="wrap">
      <header className="pagehead">
        <p className="eyebrow">Simpanan manismu</p>
        <h1>Rasa yang kamu suka.</h1>
        <p className="muted">Menu yang kamu simpan akan muncul di sini.</p>
      </header>
      <StatusView status={status} error={error} onRetry={retry}
        empty={{ title: "Belum ada menu favorit", text: "Tekan ikon hati pada menu untuk menyimpannya di sini.", to: "/katalog", action: "Jelajahi menu" }}>
        <div className="grid grid--3">{items.map((p) => <ProductCard key={p.id} product={p} showRemove />)}</div>
      </StatusView>
    </div>
  );
}
