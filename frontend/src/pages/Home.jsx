import { Link } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import StatusView from "../components/StatusView.jsx";
import ProductCard from "../components/ProductCard.jsx";
import ProductImage from "../components/ProductImage.jsx";
import CtaBand from "../components/CtaBand.jsx";
import { rupiah } from "../utils/format.js";

const notEmpty = { isEmpty: (d) => !d?.data?.length };

function Row({ title, eyebrow, link, path, empty }) {
  const { status, data, error, retry } = useFetch(path, notEmpty);
  return (
    <section className="section">
      <div className="section__head">
        <div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>
        {link && <Link className="btn btn--outline btn--sm" to={link}>Jelajahi semua →</Link>}
      </div>
      <StatusView status={status} error={error} onRetry={retry} empty={empty}>
        <div className="grid grid--4">{data?.data.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </StatusView>
    </section>
  );
}

export default function Home() {
  const top = useFetch("/products?bestSeller=1&sort=terlaris&limit=1");
  const categories = useFetch("/categories");
  const hero = top.data?.data?.[0];
  const total = top.data?.total;

  return (
    <div className="wrap">
      <section className="hero">
        <div>
          <p className="eyebrow">Sedikit jeda, banyak cerita</p>
          <h1>Kopi hangat.<br />Momen manis.</h1>
          <p className="lead">Dari tegukan pertama hingga suapan terakhir, temukan teman terbaik untuk menikmati hari. Diracik segar, disajikan dengan hati.</p>
          <div className="hero__cta">
            <Link className="btn" to="/katalog">Lihat Katalog</Link>
            <Link className="btn btn--outline" to="/daftar">Buat Akun</Link>
          </div>
          <p className="small muted">{total ? `${total} menu pilihan` : "Menu pilihan"} &nbsp;·&nbsp; Dibuat segar setiap hari</p>
        </div>
        <div className="hero__img">
          <ProductImage src={hero?.image} alt={hero?.name || "Menu maison."} category="Dessert" />
          {hero && (
            <Link to={`/menu/${hero.id}`} className="hero__tag">
              <strong>Manis yang pas.</strong>
              <span>{hero.name} · {rupiah(hero.price)}</span>
            </Link>
          )}
        </div>
      </section>

      <div className="chips">
        <span className="muted small">Lagi ingin apa?</span>
        <Link className="chip is-on" to="/katalog">Semua</Link>
        {(categories.data?.data || []).map((category) => (
          <Link key={category.id_category} className="chip" to={`/katalog?kategori=${encodeURIComponent(category.nama_kategori)}`}>
            {category.nama_kategori}
          </Link>
        ))}
      </div>

      <Row eyebrow="Pilihan yang selalu dirindukan" title="Menu Terlaris" link="/katalog?urut=terlaris&best=1" path="/products?bestSeller=1&sort=terlaris&limit=4" empty={{ title: "Belum ada menu terlaris" }} />
      <Row eyebrow="Penutup manis untuk harimu" title="Dessert Baru" link="/katalog?kategori=Dessert" path="/products?category=Dessert&sort=terbaru&limit=4" empty={{ title: "Belum ada dessert baru" }} />

      <CtaBand title="Bingung mau pilih apa?" text="Mulai dari menu terlaris kami, atau jelajahi katalog lengkap.">
        <Link className="btn" to="/katalog">Pilih menu →</Link>
      </CtaBand>
    </div>
  );
}
