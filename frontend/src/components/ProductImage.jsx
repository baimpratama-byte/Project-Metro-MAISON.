import { useEffect, useState } from "react";

const ICON = { Coffee: "", "Non-Coffee": "", Dessert: "" };

// Kalau foto belum ada di public/images, tampilkan placeholder.
export default function ProductImage({ src, alt, category, className = "" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed)
    return (
      <div className={`img-ph ${className}`} role="img" aria-label={alt}>
        <span>{ICON[category] || ""}</span>
      </div>
    );
  return <img className={className} src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}
