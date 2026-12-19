import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { request } from "../api/client.js";

export default function SearchBox({ onDone }) {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);

  // Saran pencarian 
  useEffect(() => {
    const q = value.trim();
    if (!q) { setItems([]); return; }
    let ignore = false;
    const t = setTimeout(() => {
      request(`/products?q=${encodeURIComponent(q)}&limit=4`)
        .then((r) => !ignore && setItems(r.data))
        .catch(() => !ignore && setItems([]));
    }, 250);
    return () => { ignore = true; clearTimeout(t); };
  }, [value]);

  function submit(e) {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    setOpen(false);
    navigate(`/cari?q=${encodeURIComponent(q)}`);
    onDone?.();
  }

  return (
    <form className="search" onSubmit={submit} role="search">
      <label className="sr-only" htmlFor="q">Cari menu</label>
      <input id="q" value={value} placeholder="Cari menu…" autoComplete="off"
        onChange={(e) => { setValue(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && value.trim() && (
        <div className="suggest">
          <p className="eyebrow">Saran</p>
          {items.length === 0 && <p className="muted small">Tidak ada saran.</p>}
          {items.map((p) => (
            <Link key={p.id} to={`/menu/${p.id}`} onClick={() => { setOpen(false); onDone?.(); }}>{p.name}</Link>
          ))}
          <button type="submit" className="btn btn--sm">Lihat semua hasil untuk '{value.trim()}'</button>
        </div>
      )}
    </form>
  );
}
