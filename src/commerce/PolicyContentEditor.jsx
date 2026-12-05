import { useState } from "react";
import { Eye, FileText, Info, RotateCcw, ChevronDown, Scale } from "lucide-react";
import { policySections } from "../../shared/commerce.js";
import "./PolicyContentEditor.css";

const descriptions = {
  terms: "Qué debe saber el cliente para comprar o reservar, datos de su cuenta, precios y aceptación de condiciones.",
  shipping: "Métodos de envío, disponibilidad por producto, tiempos aproximados y limitaciones de transporte.",
  returns: "Cómo solicitar cancelaciones, aclaraciones, devoluciones y qué ocurre con los reembolsos.",
  payments: "Formas de pago, promociones y cuándo se considera confirmado un cobro.",
  privacy: "Datos personales solicitados, finalidad, almacenamiento y derechos del cliente.",
};
export const notesBySection = {
  shipping: { key: "shippingNotes", label: "Información adicional de envíos", detail: "Aparece inmediatamente después de «Envíos y fechas aproximadas»." },
  returns: { key: "returnNotes", label: "Información adicional sobre devoluciones", detail: "Aparece debajo de «Devoluciones, incidencias y cancelaciones»." },
  privacy: { key: "privacyNotes", label: "Información adicional de privacidad", detail: "Aparece debajo de «Aviso de privacidad y uso de información»." },
};

export default function PolicyContentEditor({ settings, onChange }) {
  const [selected, setSelected] = useState("terms");
  const values = settings.policyContent || {};
  const selectSection = (id) => {
    setSelected(id);
    requestAnimationFrame(() => document.getElementById("policy-editor-" + id)?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };
  const setBody = (id, body) => {
    const next = { ...values };
    if (body === policySections.find(s => s.id === id)?.body) delete next[id];
    else next[id] = body;
    onChange("policyContent", next);
  };
  const resetBody = (id) => {
    const next = { ...values };
    delete next[id];
    onChange("policyContent", next);
  };
  return <section className="pe-editor" aria-label="Editor de políticas de la tienda">
    <header className="pe-intro">
      <div className="pe-eyebrow"><Scale size={16}/> CONTENIDO DE LA VENTANA DE POLÍTICAS</div>
      <h3>¿Qué texto deseas cambiar?</h3>
      <p>Los títulos de abajo son exactamente los que aparecen en «Compra con información clara». Selecciona un apartado para modificar su párrafo. Puedes restaurar el original cuando lo necesites.</p>
      <div className="pe-head-note"><Info size={17}/> Revisa los cambios legales con el responsable del negocio antes de publicarlos. Cambiar estas condiciones crea una versión nueva para las próximas aceptaciones.</div>
    </header>
    <div className="pe-layout">
      <div className="pe-sections">
        {policySections.map((section, index) => {
          const body = values[section.id] ?? section.body;
          const changed = body.trim() !== section.body.trim();
          const active = selected === section.id;
          const note = notesBySection[section.id];
          return <article className={`pe-card ${active ? "pe-active" : ""}`} key={section.id} id={"policy-editor-" + section.id}>
            <button type="button" className="pe-card-header" aria-expanded={active}
              aria-controls={"pe-card-body-" + section.id} onClick={() => setSelected(active ? "" : section.id)}>
              <span className="pe-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="pe-card-heading"><strong>{section.title}</strong><small>{descriptions[section.id]}</small></span>
              <span className="pe-state">{changed ? "Personalizado" : "Original"}</span>
              <ChevronDown size={19} className={active ? "pe-arrow-open" : ""}/>
            </button>
            {active && <div className="pe-card-body" id={"pe-card-body-" + section.id}>
              <label htmlFor={"pe-body-" + section.id}>Texto que verá el cliente bajo «{section.title}»</label>
              <textarea id={"pe-body-" + section.id} required maxLength={5000} rows={Math.min(9,Math.max(5,Math.ceil(body.length/85)))}
                value={body} onChange={event => setBody(section.id,event.target.value)} />
              <div className="pe-editor-meta">
                <small>{body.length}/5000 caracteres</small>
                <button type="button" onClick={() => resetBody(section.id)} disabled={!changed}><RotateCcw size={15}/> Restaurar texto original</button>
              </div>
              {note && <div className="pe-note-editor">
                <label htmlFor={"policy-note-" + note.key}>{note.label} <small>(opcional)</small></label>
                <p>{note.detail} Si no necesitas un segundo párrafo, déjalo vacío.</p>
                <textarea id={"policy-note-" + note.key} rows={3} maxLength={2000} value={settings[note.key] || ""}
                  onChange={event => onChange(note.key, event.target.value)} placeholder="Información adicional específica de tu vivero, sin repetir el texto principal…"/>
              </div>}
              <div className="pe-actual"><Eye size={16}/><strong>Vista previa en «Compra con información clara»</strong>
                <h4>{section.title}</h4>
                <p>{body || "Escribe un texto para mostrarlo aquí."}</p>
                {note && settings[note.key]?.trim() && <p className="pe-additional">{settings[note.key]}</p>}
              </div>
            </div>}
          </article>;
        })}
      </div>
      <aside className="pe-guide">
        <div className="pe-guide-title"><FileText size={19}/><strong>Así está organizada la ventana</strong></div>
        <p>Presiona una sección para encontrar su texto:</p>
        <ol>
          <li><button type="button" onClick={() => document.getElementById("policy-contact-sellerLegalName")?.focus()}>Responsable y contacto <small>Información del vivero, arriba</small></button></li>
          {policySections.map(section => <li key={section.id}><button type="button" onClick={() => selectSection(section.id)}>{section.title}<small>Editar párrafo {policySections.indexOf(section)+1}</small></button></li>)}
        </ol>
        <p className="pe-guide-foot">La vista previa cambia al escribir; los visitantes verán el cambio al guardar información.</p>
      </aside>
    </div>
  </section>;
}
