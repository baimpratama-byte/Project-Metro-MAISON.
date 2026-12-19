import { normalizePhone } from "../api/service.js";

export const rupiah = (n) => "Rp " + Number(n).toLocaleString("id-ID");

export function whatsappLink(text) {
  const number = normalizePhone(import.meta.env.VITE_WHATSAPP_NUMBER);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
