import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, ImagePlus, Link2, Plus, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { contactIcons } from "../components/common/ContactLinks";
import { contactPlatforms, publicContactHref } from "../../shared/contact-links.js";
import { api, updated } from "../api";
import { prepareBrandLogo } from "./prepareBrandLogo";
import "./BrandContactManager.css";

const phoneAndMail = contactPlatforms.filter(p => p.index < 2);
const socialNetworks = contactPlatforms.filter(p => p.index >= 2);
const normalizeLinks = (values) => Object.fromEntries(
  Object.entries(values || {})
    .filter(([key, value]) => /^\d+$/.test(key) && typeof value === "string" && value.trim())
    .map(([key, value]) => [key, value.trim()])
);
const brandView = (settings) => ({
  mode: ["original", "custom", "hidden"].includes(settings?.brandLogoMode)
    ? settings.brandLogoMode : "original",
  image: settings?.brandLogo || "",
});

export default function BrandContactManager() {
  const [ready, setReady] = useState(false);
  const [defaults, setDefaults] = useState({});
  const [draft, setDraft] = useState({});
  const [businessOriginal, setBusinessOriginal] = useState({ contactPhone: "", contactEmail: "", sellerAddress: "" });
  const [businessDraft, setBusinessDraft] = useState({ contactPhone: "", contactEmail: "", sellerAddress: "" });
  const [legacyContactOverrides, setLegacyContactOverrides] = useState(false);
  const [opened, setOpened] = useState({});
  const [logoOriginal, setLogoOriginal] = useState({ mode: "original", image: "" });
  const [logoDraft, setLogoDraft] = useState({ mode: "original", image: "" });
  const [busyLinks, setBusyLinks] = useState(false);
  const [busyLogo, setBusyLogo] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState("");
  const [logoError, setLogoError] = useState("");
  const [notice, setNotice] = useState("");
  const [logoNotice, setLogoNotice] = useState("");

  useEffect(() => {
    let alive = true;
    api("/admin/commerce").then(data => {
      if (!alive) return;
      const previousLinks = normalizeLinks(data.settings?.moduleText?.["Contacto y redes"] || {});
      const links = Object.fromEntries(Object.entries(previousLinks).filter(([key]) => key !== "0" && key !== "1"));
      // Preserva como valor inicial lo que el cliente veía si existían
      // enlaces antiguos de contacto; los nuevos cambios usan un solo registro.
      const business = {
        contactPhone: previousLinks["0"] || data.settings?.contactPhone || "",
        contactEmail: previousLinks["1"] || data.settings?.contactEmail || "",
        sellerAddress: data.settings?.sellerAddress || "",
      };
      const logo = brandView(data.settings);
      setDefaults(links);
      setDraft(links);
      setBusinessOriginal(business);
      setBusinessDraft(business);
      setLegacyContactOverrides(Boolean(previousLinks["0"] || previousLinks["1"]));
      setOpened(Object.fromEntries(socialNetworks.map(p => [p.index, Boolean(links[p.index])])));
      setLogoOriginal(logo);
      setLogoDraft(logo);
      setReady(true);
    }).catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);

  const currentLinks = useMemo(() => normalizeLinks(draft), [draft]);
  const businessDirty = ["contactPhone", "contactEmail", "sellerAddress"]
    .some(key => businessDraft[key]?.trim() !== businessOriginal[key]?.trim());
  const linksDirty = legacyContactOverrides || businessDirty ||
    JSON.stringify(currentLinks) !== JSON.stringify(normalizeLinks(defaults));
  const logoDirty = logoDraft.mode !== logoOriginal.mode ||
    (logoDraft.mode === "custom" && logoDraft.image !== logoOriginal.image);
  const invalid = socialNetworks.filter(p => currentLinks[p.index] && !publicContactHref(currentLinks[p.index], p.index));
  const contactValue = index => index === 0 ? businessDraft.contactPhone : businessDraft.contactEmail;
  const contactInvalid = phoneAndMail.filter(p => contactValue(p.index)?.trim() &&
    !publicContactHref(contactValue(p.index), p.index));

  useEffect(() => {
    if (!linksDirty && !logoDirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [linksDirty, logoDirty]);

  const setLink = (index, value) => {
    if (index === 0 || index === 1)
      setBusinessDraft(previous => ({ ...previous, [index === 0 ? "contactPhone" : "contactEmail"]: value }));
    else setDraft(previous => ({ ...previous, [index]: value }));
    setNotice("");
    setError("");
  };
  const addSocial = (index) => {
    setOpened(previous => ({ ...previous, [index]: true }));
    setNotice("");
  };
  const removeSocial = (index) => {
    setLink(index, "");
    setOpened(previous => ({ ...previous, [index]: false }));
  };
  const saveLinks = async (event) => {
    event.preventDefault();
    if (busyLinks || invalid.length || contactInvalid.length) return;
    setBusyLinks(true);
    setError("");
    setNotice("");
    try {
      const contact = {
        contactPhone: businessDraft.contactPhone.trim(),
        contactEmail: businessDraft.contactEmail.trim(),
        sellerAddress: businessDraft.sellerAddress.trim(),
      };
      await api("/admin/contact-profile", {
        method: "PUT", body: { ...contact, socials: currentLinks },
      });
      setDefaults(currentLinks);
      setBusinessOriginal(contact);
      setBusinessDraft(contact);
      setLegacyContactOverrides(false);
      updated();
      setNotice("Contacto, dirección y redes guardados. La información también está actualizada en Políticas y contacto.");
    } catch (e) {
      setError(e.message || "No fue posible guardar los enlaces.");
    } finally {
      setBusyLinks(false);
    }
  };

  const onLogoFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageBusy(true);
    setLogoError("");
    setLogoNotice("");
    try {
      const image = await prepareBrandLogo(file);
      setLogoDraft({ mode: "custom", image });
    } catch (e) {
      setLogoError(e.message || "No se pudo procesar el logotipo.");
    } finally {
      setImageBusy(false);
      event.target.value = "";
    }
  };
  const saveLogo = async () => {
    if (imageBusy || busyLogo || !logoDirty) return;
    setBusyLogo(true);
    setLogoError("");
    setLogoNotice("");
    try {
      await api("/admin/brand-logo", {
        method: "PUT",
        body: { mode: logoDraft.mode, image: logoDraft.mode === "custom" ? logoDraft.image : "" },
      });
      const saved = logoDraft.mode === "custom" ? logoDraft : { mode: logoDraft.mode, image: "" };
      setLogoDraft(saved);
      setLogoOriginal(saved);
      updated();
      setLogoNotice("El imagotipo se actualizó en la tienda.");
    } catch (e) {
      setLogoError(e.message || "No fue posible actualizar el logotipo.");
    } finally {
      setBusyLogo(false);
    }
  };

  if (!ready) return <section className="brand-manager"><p role={error ? "alert" : "status"}>{error || "Cargando redes y logotipo…"}</p></section>;
  const linkInput = (p) => {
    const value = p.index < 2 ? contactValue(p.index) || "" : draft[p.index] || "";
    const href = publicContactHref(value, p.index);
    return <div className="bc-link-input" key={p.index}>
      <label htmlFor={"brand-contact-" + p.index} className="bc-field-heading">
        <span className="bc-brand-icon">{contactIcons[p.index]}</span>
        <strong>{p.name}</strong>
      </label>
      <div className="bc-input-line">
        <input id={"brand-contact-" + p.index} type={p.type === "url" ? "url" : "text"}
          autoComplete="off" maxLength={500} value={value} placeholder={p.example}
          onChange={e => setLink(p.index, e.target.value)} />
        {p.index >= 2 && <button type="button" className="bc-remove-btn"
          aria-label={"Quitar " + p.name} onClick={() => removeSocial(p.index)}>
          <Trash2 size={16}/> Quitar
        </button>}
      </div>
      {value.trim() && !href && <small className="bc-field-error" role="alert">
        Escribe {p.type === "url" ? "un enlace HTTPS de " + p.name : "un número o correo válido"}.
      </small>}
      {href && <a className="bc-preview-link" href={href} target={p.index >= 2 ? "_blank" : undefined}
        rel={p.index >= 2 ? "noopener noreferrer" : undefined}>
        <ExternalLink size={14}/> {p.index >= 2 ? "Probar enlace: abre " + p.name : "Probar contacto"}
      </a>}
    </div>;
  };

  return <div className="brand-manager">
    <header className="bc-header">
      <span>PERSONALIZACIÓN DE LA TIENDA</span>
      <h1>Contacto, redes y logotipo</h1>
      <p>Aquí encontrarás el teléfono, correo y domicilio que ya registraste en Políticas y contacto, además de los enlaces a tus redes y el logotipo. Todo se actualiza sin duplicar información.</p>
    </header>

    <div className="bc-panel">
      <div className="bc-section-header">
        <div><span className="bc-overline">01 · CANALES DE COMUNICACIÓN</span>
          <h2>Contacto y redes sociales</h2>
          <p>Elige qué redes tendrá la página. Puedes cambiar la dirección o quitar un enlace cuando quieras.</p>
        </div>
        <Link2 size={26} aria-hidden="true"/>
      </div>
      <form onSubmit={saveLinks}>
        <h3 className="bc-group-heading">Información comercial guardada</h3>
        <div className="bc-contact-fields">
          {phoneAndMail.map(linkInput)}
        </div>
        <label className="bc-business-address" htmlFor="bc-business-address">
          <span className="bc-field-heading"><strong>Dirección del negocio</strong></span>
          <textarea id="bc-business-address" rows={2} maxLength={2000}
            value={businessDraft.sellerAddress}
            placeholder="La dirección que ya registraste en Políticas y contacto"
            onChange={event => {
              setBusinessDraft(previous => ({ ...previous, sellerAddress: event.target.value }));
              setNotice("");
            }}/>
        </label>
        <p className="bc-hint">Estos datos son los mismos que aparecen en Inventario del Vivero → Políticas y contacto. Al guardarlos aquí también se actualizarán allí; no necesitas volver a capturarlos.</p>
        <h3 className="bc-group-heading">Redes sociales visibles al público</h3>
        <div className="bc-network-grid">
          {socialNetworks.map(p => {
            const active = opened[p.index] || Boolean(draft[p.index]);
            return <div className={"bc-network-card" + (active ? " is-open" : "")} key={p.index}>
              {active ? linkInput(p) : <div className="bc-network-empty">
                <span className="bc-brand-icon">{contactIcons[p.index]}</span>
                <strong>{p.name}</strong>
                <span className="bc-not-configured">No configurada · no se muestra</span>
                <button type="button" className="bc-add-btn" onClick={() => addSocial(p.index)}>
                  <Plus size={15}/> Añadir enlace
                </button>
              </div>}
            </div>;
          })}
        </div>
        {error && <p className="bc-error" role="alert">{error}</p>}
        {notice && <p className="bc-success" role="status"><Check size={17}/>{notice}</p>}
        <div className="bc-actions">
          <small>{linksDirty ? "Hay cambios pendientes de guardar." : "El contacto y las redes están guardados."}</small>
          <button type="submit" className="bc-primary" disabled={!linksDirty || busyLinks || invalid.length > 0 || contactInvalid.length > 0}>
            <Save size={17}/>{busyLinks ? "Guardando…" : "Guardar contacto, dirección y redes"}
          </button>
        </div>
      </form>
    </div>

    <div className="bc-panel">
      <div className="bc-section-header">
        <div><span className="bc-overline">02 · IDENTIDAD VISUAL</span>
          <h2>Logotipo del vivero</h2>
          <p>El logo elegido se utilizará en la cabecera y el pie de página, sin deformarse.</p>
        </div>
        <ImagePlus size={26} aria-hidden="true"/>
      </div>
      <div className="bc-logo-workspace">
        <div className="bc-logo-preview">
          {logoDraft.mode === "custom" && logoDraft.image
            ? <img src={logoDraft.image} alt="Vista previa del logotipo personalizado"/>
            : logoDraft.mode === "hidden" ? <span>Nenúfares <em>en el Jardín</em></span>
            : <div className="bc-default-logo"><img src="/nenufares-monograma-limpio.svg" alt="" aria-hidden="true"/><span>Nenúfares <em>en el Jardín</em></span></div>}
          <small>{logoDraft.mode === "custom" ? "Logotipo personalizado" : logoDraft.mode === "hidden" ? "Solo nombre · sin logotipo gráfico" : "Imagotipo original"}</small>
        </div>
        <div className="bc-logo-controls">
          <label htmlFor="bc-logo-file" className="bc-upload-button">
            <Upload size={17}/> {logoDraft.mode === "custom" ? "Reemplazar logotipo" : "Subir logotipo"}
          </label>
          <input id="bc-logo-file" className="bc-file-input" type="file"
            accept="image/png,image/jpeg,image/webp" onChange={onLogoFile} disabled={imageBusy || busyLogo}/>
          <p>Se recomienda subir el imagotipo completo, con símbolo y nombre, preferentemente en PNG o WebP con fondo transparente. Se optimiza automáticamente.</p>
          {imageBusy && <p role="status">Procesando la imagen…</p>}
          <div className="bc-logo-other-actions">
            <button type="button" onClick={() => setLogoDraft({ mode: "original", image: "" })} disabled={imageBusy || busyLogo}>
              <RotateCcw size={16}/> Restaurar original
            </button>
            <button type="button" onClick={() => setLogoDraft({ mode: "hidden", image: "" })} disabled={imageBusy || busyLogo}>
              <Trash2 size={16}/> Quitar logo gráfico
            </button>
          </div>
          {logoError && <p className="bc-error" role="alert">{logoError}</p>}
          {logoNotice && <p className="bc-success" role="status"><Check size={17}/>{logoNotice}</p>}
          <div className="bc-actions">
            <small>{logoDirty ? "Logo pendiente de guardar." : "Logo guardado."}</small>
            <button type="button" className="bc-primary" onClick={saveLogo} disabled={!logoDirty || imageBusy || busyLogo}>
              <Save size={17}/>{busyLogo ? "Guardando…" : "Guardar logotipo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>;
}
