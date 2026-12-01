import { useEffect, useState } from "react";
import { api, updated } from "../api";
import { moduleText } from "../../shared/module-text.js";

const contactLabels = ["Teléfono público","Correo público","Enlace de Facebook","Enlace de Instagram","Número de WhatsApp con código de país","Enlace de TikTok","Enlace de YouTube"];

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

  return (
    <section className="commerce-panel">
      <h2>{contactOnly ? "Contacto y redes" : "Textos por módulo"}</h2>
      {!contactOnly && <p>Edita los encabezados, avisos y botones de la tienda. Los campos vacíos usan el texto original.</p>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {saved && (
        <form onSubmit={save}>
          {!contactOnly && (<label>Módulo
            <select value={selected} onChange={select} disabled={busy}>
              {Object.keys(moduleText).filter(module => module !== "Contacto y redes").map(module => <option key={module}>{module}</option>)}
            </select>
          </label>)}
          {selected === "Contacto y redes" && <p>Usa enlaces HTTPS completos y un número con código de país para WhatsApp. Si dejas teléfono o correo vacíos, se usan los datos de la tienda.</p>}
          {selected === "Paquetes y promociones" && (
            <p>Para cambiar «Imagen ilustrativa de prueba» de un paquete, ve a Inventario del Vivero → Paquetes y promociones, abre el paquete y edita «Texto de la foto».</p>
          )}
          <fieldset disabled={busy} style={{ border: 0, padding: 0, display: "grid", gap: "1rem" }}>
            {Object.entries(moduleText[selected]).map(([key, original]) => (
              <label key={key}>
                {selected === 'Contacto y redes' ? contactLabels[Number(key)] : original}
                <textarea rows={original.length > 65 ? 3 : 1} maxLength={500}
                  value={draft[key] ?? original}
                  onChange={event => {
                    setNotice("");
                    setDraft(previous => ({ ...previous, [key]: event.target.value }));
                  }} />
              </label>
            ))}
            <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>
              <button type="submit">{contactOnly ? "Guardar contacto y redes" : "Guardar textos"}</button>
              <button type="button" onClick={() => { setDraft({}); setNotice(""); }}>{contactOnly ? "Restaurar valores originales" : "Restaurar textos originales"}</button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
