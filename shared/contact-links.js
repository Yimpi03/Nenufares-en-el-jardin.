// Validación compartida entre administración y enlaces públicos.
// Nunca convierte texto arbitrario en un vínculo ejecutable.
const platforms = {
  2: ["facebook.com", "fb.com", "fb.watch"],
  3: ["instagram.com"],
  5: ["tiktok.com"],
  6: ["youtube.com", "youtu.be"],
  7: ["x.com", "twitter.com"],
};
export const contactPlatforms = [
  { index: 0, name: "Teléfono", type: "tel", example: "+52 999 123 4567" },
  { index: 1, name: "Correo electrónico", type: "email", example: "contacto@negocio.mx" },
  { index: 2, name: "Facebook", type: "url", example: "https://www.facebook.com/tu-pagina" },
  { index: 3, name: "Instagram", type: "url", example: "https://www.instagram.com/tu-usuario" },
  { index: 4, name: "WhatsApp", type: "tel", example: "+52 999 123 4567" },
  { index: 5, name: "TikTok", type: "url", example: "https://www.tiktok.com/@tu-cuenta" },
  { index: 6, name: "YouTube", type: "url", example: "https://www.youtube.com/@tu-canal" },
  { index: 7, name: "X (Twitter)", type: "url", example: "https://x.com/tu-cuenta" },
];

export function publicContactHref(raw, index) {
  if (typeof raw !== "string") return "";
  const value = raw.trim();
  if (!value || value.length > 500) return "";
  if (index === 0 || index === 4) {
    const digits = value.replace(/[\s()\-]/g, "");
    if (!/^\+?\d{7,15}$/.test(digits)) return "";
    return index === 0 ? "tel:" + digits : "https://wa.me/" + digits.replace(/^\+/, "");
  }
  if (index === 1) {
    return /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(value) ? "mailto:" + value : "";
  }
  if (!Object.hasOwn(platforms, index)) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password ||
      url.port || url.hash.length > 150 ||
      !platforms[index].some(domain => url.hostname === domain || url.hostname.endsWith("." + domain)))
      return "";
    return url.href;
  } catch {
    return "";
  }
}
