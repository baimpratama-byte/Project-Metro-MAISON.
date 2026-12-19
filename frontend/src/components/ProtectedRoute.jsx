import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// digunakan untuk memproteksi halaman, seperti halaman favorit dan keranjang
export default function ProtectedRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/masuk" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
