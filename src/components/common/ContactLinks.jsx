import { useModuleText } from "../../commerce/useModuleText";
import { publicContactHref, contactPlatforms } from "../../../shared/contact-links.js";
import "./ContactLinks.css";

export const contactIcons = [
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M6 3H3c0 10 8 18 18 18v-4l-5-2-2 2c-3-1-6-4-7-7l2-2z"/></svg>,
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>,
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path fill="currentColor" stroke="none" d="M14 22v-9h3l.5-4H14V7c0-1 .3-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v9z"/></svg>,
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>,
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M5 18 3 22l5-1.4A9 9 0 1 0 5 18Z"/><path d="M9 8c-2 2 4 8 6 6l1-1-2-1-1 1-3-3 1-1-1-2z"/></svg>,
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M14 3h3c0 2 2 4 4 4v3c-2 0-3-.5-4-1v7a5 5 0 1 1-5-5v3a2 2 0 1 0 2 2Z"/></svg>,
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="4"/><path fill="currentColor" stroke="none" d="m10 8 6 4-6 4z"/></svg>,
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 3l16 18M20 3L4 21"/><path d="M4 3h5l11 18h-5z"/></svg>,
];


export default function ContactLinks({ settings }) {
  const text = useModuleText("Contacto y redes");
  const fallback = [settings?.contactPhone, settings?.contactEmail];
  return <div className="public-contact-links" aria-label="Redes sociales y datos de contacto del vivero">
    {contactPlatforms.map(({ name, index }) => {
      const value = text(String(index)).trim() || fallback[index] || "";
      const href = publicContactHref(value, index);
      if (!href) return null;
      const external = index >= 2;
      const label = index === 0 || index === 1 ? value : name;
      return <a key={index} href={href}
        title={external ? "Abrir " + name + " del vivero" : label}
        aria-label={external ? "Visitar " + name + " de Nenúfares en el Jardín" : label}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}>
        {contactIcons[index]}<span>{label}</span>
      </a>;
    })}
  </div>;
}
