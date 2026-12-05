import { useEffect, useMemo, useState } from "react";
import { Search, Eye, Save, RotateCcw, Pencil, ArrowUpRight, Info, CheckCircle2, ChevronRight, Type, X } from "lucide-react";
import { contactIcons } from "../components/common/ContactLinks";
import "./ContactEditor.css";
import "./ModuleTextEditor.css";
import { api, updated } from "../api";
import { moduleText } from "../../shared/module-text.js";
import { editableModules, editorFields, editorModules } from "./moduleEditorConfig";

const contactLabels = ["Teléfono público", "Correo público", "Enlace de Facebook", "Enlace de Instagram", "Número de WhatsApp con código de país", "Enlace de TikTok", "Enlace de YouTube"];
const contactExamples = ["+52 …", "correo@ejemplo.com", "https://www.facebook.com/…", "https://www.instagram.com/…", "+52 …", "https://www.tiktok.com/…", "https://www.youtube.com/…"];
const contactTypes = ["tel", "email", "url", "url", "tel", "url", "url"];
const contactGroups = [
  { title: "Datos de contacto", indexes: [0, 1, 4] },
  { title: "Redes sociales", indexes: [2, 3, 5, 6] },
];

function Preview({ config, selected, getValue, focus, focusedKey }) {
  const blocks = config.preview;
  const textPiece = (key, className = "") => (
    <button
      key={key}
      type="button"
      className={`mt-preview-piece ${className} ${focusedKey === key ? "is-selected" : ""}`}
      title="Seleccionar este texto para editarlo"
      onClick={() => focus(key)}
    >{getValue(key)}</button>
  );
  return (
    <div className="mt-preview-frame" aria-label={`Vista previa orientativa de ${selected}`}>
      {selected === "Menú" && <div className="mt-preview-mark">Nenúfares <em>en el jardín</em></div>}
      {blocks.eyebrow && <div className="mt-preview-eyebrow">{blocks.eyebrow.map(key => textPiece(key))}</div>}
      {blocks.title && <div className="mt-preview-title">{blocks.title.map(key => textPiece(key))}</div>}
      {blocks.body && <div className="mt-preview-body">{blocks.body.slice(0, 2).map(key => textPiece(key))}</div>}
      {blocks.actions && <div className="mt-preview-actions">{blocks.actions.map((key, index) => (
        <span key={key} className={index === 0 ? "mt-preview-action-primary" : "mt-preview-action-secondary"}>
          {textPiece(key)}
        </span>
      ))}</div>}
      {blocks.details && <div className="mt-preview-details">{blocks.details.slice(0, 5).map(key => textPiece(key))}</div>}
      <div className="mt-preview-decoration" aria-hidden="true" />
    </div>
  );
}

export default function ModuleTextEditor({ contactOnly = false, onNavigate }) {
  const [saved, setSaved] = useState(null);
  const [selected, setSelected] = useState(contactOnly ? "Contacto y redes" : "Inicio");
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [focusedKey, setFocusedKey] = useState(null);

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

  const fields = useMemo(() => editorFields(selected), [selected]);
  const defaults = moduleText[selected] || {};
  const normalized = (value, key) => {
    const result = String(value ?? defaults[key] ?? "").trim();
    return result || defaults[key] || "";
  };
  const originals = saved?.[selected] ?? {};
  const changedKeys = fields.filter(field =>
    normalized(draft[field.key], field.key) !== normalized(originals[field.key], field.key));
  const dirty = contactOnly
    ? Object.keys(defaults).some(key => normalized(draft[key], key) !== normalized(originals[key], key))
    : changedKeys.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = e => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const getValue = key => {
    const value = draft[key] ?? defaults[key] ?? "";
    return String(value).trim() || defaults[key] || "";
  };
  const setField = (key, value) => {
    setDraft(previous => ({ ...previous, [key]: value }));
    setNotice("");
  };
  const select = module => {
    if (module === selected) return;
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Quieres descartarlos y cambiar de sección?")) return;
    setSelected(module);
    setDraft(saved?.[module] ?? {});
    setFocusedKey(null);
    setError("");
    setNotice("");
  };
  const focus = key => {
    setFocusedKey(key);
    document.getElementById(`module-edit-field-${selected.replace(/[^a-z0-9]/gi, "-")}-${key}`)?.focus();
  };
  const reset = () => {
    if (!window.confirm("¿Restaurar los textos originales de esta sección? Después presiona Guardar cambios para publicarlos.")) return;
    setDraft({});
    setNotice("Textos originales restaurados en la vista previa. Presiona «Guardar cambios» para publicarlos.");
    setError("");
  };
  const save = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = {};
      for (const key of Object.keys(defaults)) {
        const value = normalized(draft[key], key);
        if (value && value !== defaults[key]) payload[key] = value;
      }
      await api("/admin/module-text", { method: "PUT", body: { module: selected, texts: payload } });
      setSaved(previous => ({ ...previous, [selected]: payload }));
      setDraft(payload);
      updated();
      setNotice("¡Listo! Los textos se guardaron y ya se muestran en la página.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const navigate = () => {
    if (!editorModules[selected]?.manage || !onNavigate) return;
    if (dirty && !window.confirm("Tienes cambios sin guardar. ¿Quieres salir sin publicarlos?")) return;
    onNavigate(editorModules[selected].manage);
  };
  const query = search.trim().toLocaleLowerCase("es");
  const matchingModules = editableModules.filter(module => {
    if (!query) return true;
    const all = editorFields(module);
    return [module, editorModules[module].description,
      ...all.flatMap(field => [field.label, moduleText[module]?.[field.key] || ""])]
      .some(value => value.toLocaleLowerCase("es").includes(query));
  });
  const matchesSelectedModule = query && [selected, editorModules[selected]?.description || ""]
    .some(value => value.toLocaleLowerCase("es").includes(query));
  const matchingFields = !query || matchesSelectedModule ? fields : fields.filter(field =>
    [field.label, defaults[field.key] || "", field.group].some(v => v.toLocaleLowerCase("es").includes(query)));
  const visibleGroups = [...new Set(matchingFields.map(field => field.group))];
  const config = editorModules[selected];

  if (contactOnly) return (
    <section className="contact-editor">
      <header className="contact-editor-hero">
        <h2>Contacto y redes</h2>
        <p>Configura los enlaces que se muestran a los clientes en la tienda.</p>
      </header>
      {!saved && <p className="contact-editor-feedback" role={error ? "alert" : "status"}>{error || "Cargando configuración…"}</p>}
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
                    value={draft[index] ?? ""} onChange={event => setField(String(index), event.target.value)} />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <p className="contact-editor-hint">Usa enlaces HTTPS y el código de país para WhatsApp. Si el teléfono o correo quedan vacíos, se usan los datos comerciales del vivero.</p>
        <div className="contact-editor-actions">
          <button type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar contacto y redes"}</button>
          <button type="button" disabled={busy} onClick={reset}>Restaurar enlaces originales</button>
          {error && <p className="contact-editor-feedback" role="alert">{error}</p>}
          {notice && <p className="contact-editor-feedback" role="status">{notice}</p>}
        </div>
      </form>}
    </section>
  );

  return (
    <section className="module-editor">
      <header className="mt-header">
        <span className="mt-kicker"><Type size={16}/> CONTENIDO DE LA TIENDA</span>
        <h1>Editar textos de la página</h1>
        <p>Elige una sección, identifica el texto por su función y observa cómo quedará antes de guardarlo. Solo se modifica el contenido, no la estructura ni los pagos.</p>
      </header>
      {!saved && <p className="mt-feedback" role={error ? "alert" : "status"}>{error || "Cargando contenido editable…"}</p>}
      {saved && <div className="mt-workspace">
        <aside className="mt-sections">
          <label className="mt-search">
            <Search size={17} aria-hidden="true"/>
            <input type="search" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Buscar sección o texto…" aria-label="Buscar textos editables"/>
            {search && <button type="button" aria-label="Borrar búsqueda" onClick={() => setSearch("")}><X size={15}/></button>}
          </label>
          <p className="mt-section-caption">SECCIONES DE LA PÁGINA</p>
          <nav aria-label="Secciones con textos editables" className="mt-section-list">
            {matchingModules.map(module => (
              <button key={module} type="button" className={`mt-section-option ${selected === module ? "active" : ""}`}
                aria-current={selected === module ? "true" : undefined}
                onClick={() => select(module)}>
                <span>{module}<small>{editorFields(module).length} textos</small></span>
                <ChevronRight size={17} aria-hidden="true"/>
              </button>
            ))}
            {!matchingModules.length && <p className="mt-no-results">No encontramos ese texto. Prueba otra palabra.</p>}
          </nav>
        </aside>

        <div className="mt-editor-body">
          <header className="mt-section-intro">
            <div>
              <span className="mt-placement">UBICACIÓN · {config.placement}</span>
              <h2>{selected}</h2>
              <p>{config.description}</p>
            </div>
            <span className="mt-field-count">{fields.length} textos disponibles</span>
          </header>
          {config.note && <div className="mt-help"><Info size={18} aria-hidden="true"/><p>{config.note}</p></div>}
          {config.manage && <div className="mt-management">
            <div>
              <strong>¿Buscas modificar productos, fotos u otra información?</strong>
              <p>Esa información se administra desde su sección específica, no desde los textos generales.</p>
            </div>
            <button type="button" onClick={navigate}>{config.manage.label}<ArrowUpRight size={17}/></button>
          </div>}
          {error && <p className="mt-feedback is-error" role="alert">{error}</p>}
          {notice && <p className="mt-feedback" role="status"><CheckCircle2 size={18}/>{notice}</p>}
          <form onSubmit={save} className="mt-form">
            <div className="mt-form-groups">
              {visibleGroups.map((group, idx) => (
                <section className="mt-field-group" key={group}>
                  <div className="mt-group-heading">
                    <span className="mt-group-index">{String(idx + 1).padStart(2, "0")}</span>
                    <h3>{group}</h3>
                  </div>
                  <div className="mt-fields">
                    {matchingFields.filter(field => field.group === group).map(field => {
                      const original = defaults[field.key];
                      const current = draft[field.key] ?? original;
                      const customized = normalized(current, field.key) !== original;
                      const id = `module-edit-field-${selected.replace(/[^a-z0-9]/gi, "-")}-${field.key}`;
                      return <div className={`mt-field ${focusedKey === field.key ? "mt-field-focused" : ""}`} key={field.key}>
                        <div className="mt-field-top">
                          <label htmlFor={id}>{field.label}</label>
                          <span className={`mt-edited-tag ${customized ? "customized" : ""}`}>
                            {customized ? "Personalizado" : "Texto original"}
                          </span>
                        </div>
                        {field.tip && <small className="mt-conditional-note"><Info size={13}/>{field.tip}</small>}
                        <textarea id={id} maxLength={500} rows={original.length > 80 ? 3 : 2}
                          value={current} disabled={busy}
                          onFocus={() => setFocusedKey(field.key)}
                          onChange={e => setField(field.key, e.target.value)} />
                        <div className="mt-field-bottom">
                          <small>Original: {original || "Sin texto predeterminado"}</small>
                          <span>{current.length}/500</span>
                        </div>
                      </div>;
                    })}
                  </div>
                </section>
              ))}
              {!matchingFields.length && <div className="mt-no-results">No hay coincidencias en «{selected}». Selecciona otra sección o borra la búsqueda.</div>}
            </div>
            <div className="mt-save-bar">
              <div className="mt-save-info">
                <strong>{dirty ? `${changedKeys.length} ${changedKeys.length === 1 ? "cambio pendiente" : "cambios pendientes"}` : "Todo guardado"}</strong>
                <small>Los clientes verán los cambios al guardar.</small>
              </div>
              <button type="button" className="mt-reset" disabled={busy} onClick={reset}>
                <RotateCcw size={16}/> Restaurar originales
              </button>
              <button type="submit" className="mt-save" disabled={!dirty || busy}>
                <Save size={17}/>{busy ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
        <aside className="mt-preview-column">
          <div className="mt-preview-header"><Eye size={18}/><div><strong>Vista previa</strong><small>Cambia mientras escribes</small></div></div>
          <Preview config={config} selected={selected} getValue={getValue} focus={focus} focusedKey={focusedKey}/>
          <p className="mt-preview-hint"><Pencil size={15}/> Toca un texto de la vista previa para ir al campo que lo modifica.</p>
          <p className="mt-preview-disclaimer">Es una representación orientativa de esta sección. El diseño real conserva sus imágenes y espacios originales.</p>
        </aside>
      </div>}
    </section>
  );
}
