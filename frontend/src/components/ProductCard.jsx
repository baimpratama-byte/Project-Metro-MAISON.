import { Link } from "react-router-dom";
import ProductImage from "./ProductImage.jsx";
import { rupiah } from "../utils/format.js";
import { useShop } from "../context/ShopContext.jsx";
import { useRequireAuth } from "../context/AuthContext.jsx";

export default function ProductCard({ product, showRemove = false }) {
  const { favorites, toggleFavorite } = useShop();
  const requireAuth = useRequireAuth();
  const fav = favorites.includes(product.id);

  const onHeart = () => requireAuth() && toggleFavorite(product);

  return (
    <article className="pcard">
      <div className="pcard__media">
        <Link to={`/menu/${product.id}`} aria-label={product.name}>
          <ProductImage src={product.image} alt={product.name} category={product.category} />
        </Link>
        <span className={`badge ${product.soldOut ? "badge--out" : ""}`}>
          {product.soldOut ? "Habis" : product.bestSeller ? "Best Seller" : product.category}
        </span>
        <button className={`heart ${fav ? "is-on" : ""}`} onClick={onHeart} aria-pressed={fav} aria-label={fav ? "Hapus dari favorit" : "Simpan ke favorit"}>
          {fav ? "♥" : "♡"}
        </button>
      </div>
      <div className="pcard__body">
        <p className="eyebrow">{product.category}</p>
        <Link to={`/menu/${product.id}`}><h3>{product.name}</h3></Link>
        <div className="pcard__foot">
          <span className="price">{rupiah(product.price)}</span>
          <Link to={`/menu/${product.id}`} className="more">Lihat →</Link>
        </div>
        {showRemove && (
          <button className="btn btn--outline btn--sm btn--block" onClick={() => toggleFavorite(product)}>Hapus dari favorit</button>
        )}
      </div>
    </article>
  );
}
