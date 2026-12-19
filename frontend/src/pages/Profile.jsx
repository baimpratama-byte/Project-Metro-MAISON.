import { useEffect, useState } from "react";
import { addresses as addressApi } from "../api/service.js";
import { useAuth } from "../context/AuthContext.jsx";

const EMPTY_ADDRESS = {
  nama_penerima: "",
  no_telepon: "",
  alamat_lengkap: "",
  provinsi: "",
  kota: "",
  kecamatan: "",
  kode_pos: "",
  catatan: "",
  is_default: true,
};

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [profile, setProfile] = useState({ nama_lengkap: user?.name || "", username: user?.username || "" });
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    addressApi.list()
      .then((result) => { if (active) setSavedAddresses(result.data); })
      .catch((cause) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoadingAddresses(false); });
    return () => { active = false; };
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await updateProfile(profile);
      setMessage("Profil berhasil diperbarui.");
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveAddress(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await addressApi.create(address);
      setSavedAddresses((existing) => [result.address, ...existing]);
      setAddress(EMPTY_ADDRESS);
      setMessage("Alamat berhasil disimpan.");
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSaving(false);
    }
  }

  function setProfileField(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  function setAddressField(field, value) {
    setAddress((current) => ({ ...current, [field]: value }));
  }

  return (
    <div className="wrap">
      <header className="pagehead">
        <p className="eyebrow">Akun pelanggan</p>
        <h1>Profil & alamat.</h1>
      </header>

      <div className="grid grid--2">
        <section className="card form">
          <h2>Informasi profil</h2>
          <form onSubmit={saveProfile} className="form">
            <label>Nama lengkap<input value={profile.nama_lengkap} onChange={(event) => setProfileField("nama_lengkap", event.target.value)} required maxLength={100} /></label>
            <label>Username<input value={profile.username} onChange={(event) => setProfileField("username", event.target.value)} required maxLength={50} autoComplete="username" /></label>
            <button className="btn" disabled={saving}>{saving ? "Menyimpan…" : "Simpan profil"}</button>
          </form>
        </section>

        <section className="card form">
          <h2>Tambah alamat pengiriman</h2>
          <form onSubmit={saveAddress} className="form">
            <label>Nama penerima<input value={address.nama_penerima} onChange={(event) => setAddressField("nama_penerima", event.target.value)} required maxLength={100} /></label>
            <label>Nomor telepon<input value={address.no_telepon} onChange={(event) => setAddressField("no_telepon", event.target.value)} required maxLength={20} autoComplete="tel" /></label>
            <label>Alamat lengkap<textarea value={address.alamat_lengkap} onChange={(event) => setAddressField("alamat_lengkap", event.target.value)} required /></label>
            <label>Provinsi<input value={address.provinsi} onChange={(event) => setAddressField("provinsi", event.target.value)} required maxLength={100} /></label>
            <label>Kota<input value={address.kota} onChange={(event) => setAddressField("kota", event.target.value)} required maxLength={100} /></label>
            <label>Kecamatan<input value={address.kecamatan} onChange={(event) => setAddressField("kecamatan", event.target.value)} required maxLength={100} /></label>
            <label>Kode pos<input value={address.kode_pos} onChange={(event) => setAddressField("kode_pos", event.target.value)} required maxLength={10} /></label>
            <label>Catatan<textarea value={address.catatan} onChange={(event) => setAddressField("catatan", event.target.value)} /></label>
            <label className="check"><input type="checkbox" checked={address.is_default} onChange={(event) => setAddressField("is_default", event.target.checked)} /> Jadikan alamat utama</label>
            <button className="btn" disabled={saving}>{saving ? "Menyimpan…" : "Simpan alamat"}</button>
          </form>
        </section>
      </div>

      {error && <p className="form__error" role="alert">{error}</p>}
      {message && <p className="hint" role="status">{message}</p>}

      <section className="section">
        <h2>Alamat tersimpan</h2>
        {loadingAddresses ? <p className="muted">Memuat alamat…</p> : savedAddresses.length === 0
          ? <p className="muted">Belum ada alamat. Tambahkan alamat agar dapat checkout.</p>
          : <div className="grid grid--2">
            {savedAddresses.map((item) => (
              <article className="card" key={item.id_address}>
                <strong>{item.nama_penerima}</strong>{item.is_default ? <span className="badge">Utama</span> : null}
                <p className="small">{item.no_telepon}</p>
                <p className="small muted">{item.alamat_lengkap}<br />{item.kecamatan}, {item.kota}, {item.provinsi} {item.kode_pos}</p>
              </article>
            ))}
          </div>}
      </section>
    </div>
  );
}
