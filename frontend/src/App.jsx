import { Routes, Route, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import Toast from "./components/Toast.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import Catalog from "./pages/Catalog.jsx";
import Search from "./pages/Search.jsx";
import Detail from "./pages/Detail.jsx";
import Favorites from "./pages/Favorites.jsx";
import Cart from "./pages/Cart.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Profile from "./pages/Profile.jsx";
import Checkout from "./pages/Checkout.jsx";
import OrderHistory from "./pages/OrderHistory.jsx";
import OrderDetail from "./pages/OrderDetail.jsx";
import NotFound from "./pages/NotFound.jsx";

function MainLayout() {
  const { pathname } = useLocation();
  useEffect(() => {window.scrollTo(0, 0)}, [pathname]);
  return (
    <>
      <Navbar />
      <main className="page"><Outlet /></main>
      <Footer />
      <Toast />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Halaman login & daftar tanpa navbar utama */}
      <Route path="/masuk" element={<Login />} />
      <Route path="/daftar" element={<Register />} />

      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/katalog" element={<Catalog />} />
        <Route path="/cari" element={<Search />} />
        <Route path="/menu/:id" element={<Detail />} />
        {/* Rute terproteksi */}
        <Route element={<ProtectedRoute />}>
          <Route path="/favorit" element={<Favorites />} />
          <Route path="/keranjang" element={<Cart />} />
          <Route path="/profil" element={<Profile />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/pesanan" element={<OrderHistory />} />
          <Route path="/pesanan/:id" element={<OrderDetail />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
