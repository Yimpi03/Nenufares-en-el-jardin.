import { useEffect, useState } from "react";
import { api, updated } from "../api";
import { moduleText } from "../../shared/module-text.js";

export default function ModuleTextEditor() {
  const [saved, setSaved] = useState(null);
  const [selected, setSelected] = useState("Inicio");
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
      setDraft(overrides.Inicio ?? {});
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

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
      <h2>Textos por módulo</h2>
      <p>Edita los encabezados, avisos y botones de la tienda. Los campos vacíos usan el texto original.</p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {saved && (
        <form onSubmit={save}>
          <label>Módulo
            <select value={selected} onChange={select} disabled={busy}>
              {Object.keys(moduleText).map(module => <option key={module}>{module}</option>)}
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
