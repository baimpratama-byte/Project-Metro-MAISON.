import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useShop } from "../context/ShopContext.jsx";
import SearchBox from "./SearchBox.jsx";

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const { cart, favorites, showToast } = useShop();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const count = cart.reduce((s, i) => s + i.qty, 0);

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      showToast({ type: "error", title: "Logout gagal", detail: error.message });
    } finally {
      close();
      navigate("/");
    }
  }

  return (
    <header className="nav">
      <div className="wrap nav__inner">
        <Link to="/" className="brand" onClick={close}>
          maison.<small>COFFEE & DESSERT</small>
        </Link>
        <button className="nav__toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Buka menu">☰</button>

        <div className={`nav__menu ${open ? "is-open" : ""}`}>
          <nav className="nav__links">
            <NavLink to="/" end onClick={close}>Beranda</NavLink>
            <NavLink to="/katalog" onClick={close}>Katalog</NavLink>
            <NavLink to="/favorit" onClick={close}>Favorit{favorites.length > 0 && <i className="count">{favorites.length}</i>}</NavLink>
            <NavLink to="/keranjang" onClick={close}>Keranjang{count > 0 && <i className="count">{count}</i>}</NavLink>
          </nav>
          <SearchBox onDone={close} />
          <div className="nav__auth">
            {isAuthenticated ? (
              <>
                <span className="muted small">Halo, {user?.name?.split(" ")[0]}</span>
                <Link to="/profil" className="btn btn--outline btn--sm" onClick={close}>Profil</Link>
                <Link to="/pesanan" className="btn btn--outline btn--sm" onClick={close}>Pesanan</Link>
                <button className="btn btn--outline btn--sm" onClick={handleLogout}>Keluar</button>
              </>
            ) : (
              <>
                <Link to="/masuk" className="btn btn--outline btn--sm" onClick={close}>Masuk</Link>
                <Link to="/daftar" className="btn btn--sm" onClick={close}>Daftar</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
