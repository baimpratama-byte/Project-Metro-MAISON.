import { Link } from "react-router-dom";
import ProductImage from "./ProductImage.jsx";

export default function AuthLayout({ image, children }) {
  return (
    <div className="auth">
      <header className="wrap auth__top">
        <Link to="/" className="brand">maison.</Link>
        <Link to="/" className="btn btn--outline btn--sm">Kembali ke Beranda</Link>
      </header>
      <div className="wrap auth__grid">
        <div className="auth__form">{children}</div>
        <div className="auth__art">
          <ProductImage src={image} alt="Hidangan penutup maison." category="Dessert" />
          <div className="auth__quote">
            <h2>Selalu ada alasan untuk menikmati yang manis.</h2>
            <p>Freshly made. Thoughtfully served.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
