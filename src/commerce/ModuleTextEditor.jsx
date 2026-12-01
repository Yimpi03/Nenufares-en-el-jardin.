import { useEffect, useState } from "react";
import { contactIcons } from "../components/common/ContactLinks";
import "./ContactEditor.css";
import { api, updated } from "../api";
import { moduleText } from "../../shared/module-text.js";

const contactLabels = ["Teléfono público","Correo público","Enlace de Facebook","Enlace de Instagram","Número de WhatsApp con código de país","Enlace de TikTok","Enlace de YouTube"];

const contactExamples = ["+52 …", "correo@ejemplo.com", "https://www.facebook.com/…", "https://www.instagram.com/…", "+52 …", "https://www.tiktok.com/…", "https://www.youtube.com/…"];
const contactTypes = ["tel", "email", "url", "url", "tel", "url", "url"];
const contactGroups = [
  { title: "Datos de contacto", indexes: [0, 1, 4] },
  { title: "Redes sociales", indexes: [2, 3, 5, 6] }
];

export default function ModuleTextEditor({ contactOnly = false }) {
  const [saved, setSaved] = useState(null);
  const [selected, setSelected] = useState(contactOnly ? "Contacto y redes" : "Inicio");
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    api("/admin/commerce").then(data => {
      if (!active) return;
      const overrides = data.settings?.moduleText ?? {};
      setSaved(overrides);
      setDraft(overrides[contactOnly ? "Contacto y redes" : "Inicio"] ?? {});
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [contactOnly]);

  const select = event => {
    const module = event.target.value;
    setSelected(module);
    setDraft(saved[module] ?? {});
    setNotice("");
    setError("");
  };

  const save = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api("/admin/module-text", { method: "PUT", body: { module: selected, texts: draft } });
      setSaved(previous => ({ ...previous, [selected]: draft }));
      updated();
      setNotice("Textos guardados.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (contactOnly) return (
    <section className="contact-editor">
      <header className="contact-editor-hero">
        <h2>Contacto y redes</h2>
        <p>Configura los enlaces que se muestran a los clientes.</p>
      </header>
      {!saved && <p className="contact-editor-feedback" role={error ? "alert" : "status"}>
        {error || "Cargando configuración…"}
      </p>}
      {saved && <form onSubmit={save}>
        {contactGroups.map(group => (
          <fieldset className="contact-editor-group" key={group.title} disabled={busy}>
            <legend>{group.title}</legend>
            <div className="contact-editor-grid">
              {group.indexes.map(index => (
                <label key={index}>
                  <span className="contact-editor-label">
                    <span className={`contact-editor-icon contact-editor-icon-${index}`}>{contactIcons[index]}</span>
                    {contactLabels[index]}
                  </span>
                  <input type={contactTypes[index]} maxLength={500} placeholder={contactExamples[index]}
                    value={draft[index] ?? ""} onChange={event => {
                      setNotice("");
                      setDraft(previous => ({ ...previous, [index]: event.target.value }));
                    }} />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <p className="contact-editor-hint">Usa enlaces HTTPS y el código de país para WhatsApp. Si el teléfono o correo quedan vacíos, se usan los datos de la tienda.</p>
        <div className="contact-editor-actions">
          <button type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar contacto y redes"}</button>
          <button type="button" disabled={busy} onClick={() => { setDraft({}); setNotice(""); }}>Restaurar valores originales</button>
          {error && <p className="contact-editor-feedback" role="alert">{error}</p>}
          {notice && <p className="contact-editor-feedback" role="status">{notice}</p>}
        </div>
      </form>}
    </section>
  );

  return (
    <section className="commerce-panel">
      <h2>Textos por módulo</h2>
      <p>Edita los encabezados, avisos y botones de la tienda. Los campos vacíos usan el texto original.</p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {saved && (
        <form onSubmit={save}>
          <label>Módulo
            <select value={selected} onChange={select} disabled={busy}>
              {Object.keys(moduleText).filter(module => module !== "Contacto y redes").map(module => <option key={module}>{module}</option>)}
            </select>
          </label>
          {selected === "Paquetes y promociones" && (
            <p>Para cambiar «Imagen ilustrativa de prueba» de un paquete, ve a Inventario del Vivero → Paquetes y promociones, abre el paquete y edita «Texto de la foto».</p>
          )}
          <fieldset disabled={busy} style={{ border: 0, padding: 0, display: "grid", gap: "1rem" }}>
            {Object.entries(moduleText[selected]).map(([key, original]) => (
              <label key={key}>
                {original}
                <textarea rows={original.length > 65 ? 3 : 1} maxLength={500}
                  value={draft[key] ?? original}
                  onChange={event => {
                    setNotice("");
                    setDraft(previous => ({ ...previous, [key]: event.target.value }));
                  }} />
              </label>
            ))}
            <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>
              <button type="submit">Guardar textos</button>
              <button type="button" onClick={() => { setDraft({}); setNotice(""); }}>Restaurar textos originales</button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
