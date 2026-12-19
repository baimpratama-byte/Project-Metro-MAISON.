import { Link } from "react-router-dom";
import { useShop } from "../context/ShopContext.jsx";

export default function Toast() {
  const { toast, hideToast } = useShop();
  if (!toast) return null;
  const error = toast.type === "error";
  return (
    <div className="toast" role="status" aria-live="polite">
      <strong className={error ? "toast__title is-error" : "toast__title"}>{error ? "" : "✓ "}{toast.title}</strong>
      <p>{toast.detail}</p>
      {toast.cart && (
        <div className="toast__actions">
          <Link className="btn btn--sm" to="/keranjang" onClick={hideToast}>Lihat Keranjang →</Link>
          <Link className="btn btn--sm" to="/katalog" onClick={hideToast}>Lanjut pilih menu</Link>
        </div>
      )}
    </div>
  );
}
