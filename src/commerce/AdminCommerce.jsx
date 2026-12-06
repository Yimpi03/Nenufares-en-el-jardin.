import { useEffect, useState } from "react";
import {
  Truck,
  Plane,
  Store,
  Package,
  Gift,
  ChevronDown,
  Save,
  Plus,
  CheckCircle2,
  Mail,
  MapPin,
  ShieldCheck,
  Info,
  Eye,
  Phone,
  Tag,
  CalendarDays,
} from "lucide-react";
import { api, updated } from "../api";
import { money } from "../../shared/commerce";
import { PolicyLink } from "./Policies";
import PolicyContentEditor from "./PolicyContentEditor";
import { newIdentifier } from "./identifiers";
async function preparePackagePhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
    throw new Error("Elige una foto JPG, PNG o WebP de hasta 15 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.72, 0.54, 0.35]) {
      const image = canvas.toDataURL("image/jpeg", quality);
      if (image.length <= 500000 && image.startsWith("data:image/jpeg;base64,")) return image;
    }
    throw new Error("La foto es demasiado pesada. Prueba con una imagen más pequeña.");
  } finally {
    bitmap.close();
  }
}

const families = [
  ["fish", "Peces"],
  ["waterlily", "Nenúfares"],
  ["lotus", "Lotos"],
  ["seeds", "Semillas"],
  ["other", "Otros"],
];
const familyLabel = (values) =>
  values.map((v) => families.find(([id]) => id === v)?.[1] || v).join(" · ");
export default function AdminCommerce({ tab, embedded = false, onManagePickups }) {
  const [data, setData] = useState(null),
    [clients, setClients] = useState([]),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [photoBusy, setPhotoBusy] = useState(false),
    [newPackageId, setNewPackageId] = useState(null);
  useEffect(() => {
    let live = true;
    const load =
      tab === "clientes"
        ? api("/admin/clients").then((r) => {
            if (live) setClients(r);
          })
        : api("/admin/commerce").then((r) => {
            if (live) setData(r);
          });
    load.catch((e) => {
      if (live) setError(e.message);
    });
    return () => {
      live = false;
    };
  }, [tab]);
  const save = async (path, body) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(path, { method: "PUT", body });
      updated();
      setNotice("Cambios guardados correctamente.");
      if (path.startsWith("/admin/packages/")) setNewPackageId(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const edit = (kind, index, key, value) => {
    setNotice("");
    setData((d) => ({
      ...d,
      [kind]: d[kind].map((x, i) => i === index
        ? kind === "shipping" && ["local","national","correos_nacional","pickup"].includes(x.id)
          ? { ...x, [key]: value, quoteRequired: false }
          : { ...x, [key]: value }
        : x),
    }));
  };
  const setting = (key, value) => {
    setNotice("");
    setData((d) => ({ ...d, settings: { ...d.settings, [key]: value } }));
  };
  const heading = {
    clientes: [
      "CLIENTES DE LA TIENDA",
      "Clientes registrados",
      "Consulta tus clientes y su correo de contacto.",
    ],
    envios: [
      "LOGÍSTICA Y ENTREGAS",
      "Costos de envío",
      "Configura las tarifas y condiciones que verá el cliente al comprar.",
    ],
    paquetes: [
      "COMBINACIONES DEL VIVERO",
      "Paquetes y promociones",
      "Diseña tus paquetes, define la oferta y administra sus existencias.",
    ],
    politicas: [
      "INFORMACIÓN DE TU NEGOCIO",
      "Políticas y contacto",
      "Mantén actualizados tus datos y las condiciones de atención.",
    ],
  }[tab];
  return (
    <section
      className={`commerce-panel inv-commerce ${embedded ? "inv-embedded" : ""}`}
    >
      <header className="inv-section-heading">
        <div>
          <p className="inv-eyebrow">{heading[0]}</p>
          <h2>{heading[1]}</h2>
          <p>{heading[2]}</p>
        </div>
        {tab === "paquetes" && data && (
          <button
            className="inv-primary-button"
            onClick={() => {
              setNotice("");
              const newId = `promo-${newIdentifier()}`;
              setNewPackageId(newId);
              setData((d) => ({
                ...d,
                packages: [
                  ...d.packages,
                  {
                    id: newId,
                    title: "Nuevo paquete",
                    subtitle: "",
                    description: "",
                    image: "",
                    imageCaption: "",
                    basePrice: 0,
                    promotionPrice: null,
                    families: ["lotus"],
                    stock: 0,
                    logisticsUnits: 1,
                    active: false,
                    theme: "card-green",
                  },
                ],
              }));
            }}
          >
            <Plus size={16} /> Nuevo paquete
          </button>
        )}
      </header>
      {error && (
        <p className="commerce-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="inv-notice" role="status">
          <CheckCircle2 size={16} />
          {notice}
        </p>
      )}
      {tab === "clientes" ? (
        <div className="inv-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Correo electrónico</th>
                <th>Rol</th>
                <th>Pedidos</th>
                <th>Registro</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.nombre} {c.apellido}
                  </td>
                  <td>{c.email}</td>
                  <td>{c.rol}</td>
                  <td>{c.pedidos}</td>
                  <td>{new Date(c.creado_en).toLocaleDateString("es-MX")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : !data ? (
        <div className="inv-loading" role="status">
          <Package size={24} strokeWidth={1.4} />
          <p>Cargando información del vivero…</p>
        </div>
      ) : tab === "envios" ? (
        <>
          <div className="inv-inline-note">
            <Info size={17} />
            <p>
              Recoger en sucursal está activo, es gratuito y únicamente
              aplica para peces. Su fecha y hora se asignan por pedido en
              Gestión de Pedidos, no en esta pantalla. El envío local cobra
              una tarifa por viaje; DHL y Correos cobran según las cajas
              necesarias y las tarifas que configures.
            </p>
          </div>
          <div className="inv-config-grid">
            {data.shipping.map((m, i) => {
              if (m.id === "pickup") return (
                <section className="inv-config-card inv-pickup-card" key={m.id} aria-label="Recoger en sucursal: activo">
                  <div className="inv-pickup-heading">
                    <span className="inv-config-icon"><Store size={22} strokeWidth={1.5}/></span>
                    <div>
                      <h3>Recoger en sucursal</h3>
                      <p>Exclusivamente para peces</p>
                    </div>
                    <span className="inv-badge available">Activo</span>
                  </div>
                  <div className="inv-pickup-facts">
                    <div><small>Costo para el cliente</small><strong>Gratis · $0.00</strong></div>
                    <div><small>Fecha y hora</small><strong>Las asigna el administrador</strong></div>
                  </div>
                  <p className="inv-pickup-description">
                    Después de confirmarse el pago, el administrador programa la fecha y la hora
                    para <strong>cada pedido</strong>. El cliente puede consultar la cita en
                    <strong> Mi perfil → Mis pedidos</strong> una vez que el administrador guarde la programación.
                  </p>
                  <p className="inv-pickup-help">
                    El cliente será informado antes de pagar de que la asignación puede tardar
                    hasta 24 horas. La fecha de recolección puede ser posterior.
                  </p>
                  {onManagePickups && <button type="button" className="inv-primary-button inv-pickup-action"
                    onClick={onManagePickups}>
                    <CalendarDays size={17}/> Ver pedidos de recolección y asignar fecha/hora
                  </button>}
                </section>
              );
              const Icon =
                m.id === "pickup" ? Store : m.id === "air" ? Plane : Truck;
              return (
                <details className="inv-config-card" key={m.id}>
                  <summary>
                    <span className="inv-config-icon">
                      <Icon size={22} strokeWidth={1.5} />
                    </span>
                    <span className="inv-config-title">
                      <strong>{m.label}</strong>
                      <small>{familyLabel(m.families)}</small>
                    </span>
                    <ChevronDown className="inv-chevron" size={16} />
                    <span className="inv-config-bottom">
                      <span
                        className={`inv-badge ${!m.enabled ? "out" : m.quoteRequired ? "low" : "available"}`}
                      >
                        {!m.enabled
                          ? "No disponible"
                          : m.quoteRequired
                            ? "Por cotizar"
                            : "Tarifa activa"}
                      </span>
                      <strong>
                        {m.quoteRequired ? "Por confirmar" : money(m.cost)}
                        {["national","correos_nacional"].includes(m.id) && <small>por caja de hasta {m.itemsPerBox || 2} productos</small>}
                        <small>
                          {m.minDays}–{m.maxDays} días hábiles
                        </small>
                      </strong>
                    </span>
                  </summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      save(`/admin/shipping/${m.id}`, { ...m,
                        quoteRequired: ["local","national","correos_nacional","pickup"].includes(m.id) ? false : m.quoteRequired
                      });
                    }}
                  >
                    <div className="inv-form-grid">
                      {[
                        ["label", "Nombre del método"],
                        ["carrier", "Transportista"],
                      ].map(([key, label]) => (
                        <label key={key}>
                          {label}
                          <input
                            required
                            value={m[key]}
                            onChange={(e) =>
                              edit("shipping", i, key, e.target.value)
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <div className="inv-form-grid three">
                      {[
                        ["cost", "Costo · MXN"],
                        ["minDays", "Días mínimos"],
                        ["maxDays", "Días máximos"],
                      ].map(([key, label]) => (
                        <label key={key}>
                          {label}
                          <input
                            required
                            type="number"
                            min={key === "maxDays" ? m.minDays : 0}
                            max={key === "cost" ? 1000000 : 365}
                            step={key === "cost" ? ".01" : 1}
                            value={m[key]}
                            onChange={(e) =>
                              edit("shipping", i, key, Number(e.target.value))
                            }
                          />
                        </label>
                      ))}
                    </div>
                    {["national","correos_nacional"].includes(m.id) && (
                      <label>
                        Máximo de productos físicos por caja
                        <input type="number" min="1" max="1000" step="1" required
                          value={m.itemsPerBox || 2}
                          onChange={(e) => edit("shipping",i,"itemsPerBox",Number(e.target.value))}/>
                        <small>Al rebasar esta cantidad, se calcula una caja adicional con la misma tarifa.</small>
                      </label>
                    )}
                    {m.id === "local" && <p className="inv-form-hint">
                      Se cobra una sola tarifa por viaje a una misma dirección, aunque el cliente compre varios productos, siempre que quepan en el vehículo.
                    </p>}
                    {m.id === "pickup" && <p className="inv-form-hint">
                      Gratuito y disponible únicamente para peces. La fecha y hora se asignan después del pago en Gestión de Pedidos.
                    </p>}
                    {["air","correos_sucursal"].includes(m.id) && <p className="inv-form-hint">
                      Método deshabilitado. El aéreo no se ofrecerá hasta contar con información del transportista; Correos utiliza su opción nacional.
                    </p>}
                    <label>
                      Condiciones de entrega
                      <textarea
                        rows={3}
                        value={m.notes}
                        onChange={(e) =>
                          edit("shipping", i, "notes", e.target.value)
                        }
                      />
                    </label>
                    <p className="inv-form-hint">
                      {["national","correos_nacional"].includes(m.id)
                        ? "Cálculo automático: cajas necesarias × tarifa por caja. No se solicitará cotización manual."
                        : "El sistema aplica directamente el precio guardado para este método."}
                    </p>
                    <label className="inv-toggle-row">
                      <span>
                        <strong>Método disponible</strong>
                        <small>
                          Mostrar esta opción a categorías compatibles.
                        </small>
                      </span>
                      <input
                        type="checkbox"
                        checked={m.enabled}
                        disabled={["air","correos_sucursal"].includes(m.id)}
                        onChange={(e) =>
                          edit("shipping", i, "enabled", e.target.checked)
                        }
                      />
                    </label>
                    <button className="inv-primary-button" disabled={busy}>
                      <Save size={14} />
                      Guardar tarifa
                    </button>
                  </form>
                </details>
              );
            })}
          </div>
        </>
      ) : tab === "paquetes" ? (
        <>
          <div className="inv-inline-note">
            <Package size={17} />
            <p>
              Las existencias corresponden a paquetes completos y son
              independientes de los productos individuales.
            </p>
          </div>
          <div className="inv-config-grid">
            {data.packages.map((p, i) => (
              <details
                className="inv-config-card inv-package-card"
                key={p.id}
                open={p.id === newPackageId ? true : undefined}
                onToggle={(e) => {
                  if (!e.currentTarget.open && p.id === newPackageId)
                    setNewPackageId(null);
                }}
              >
                <summary>
                  <span className="inv-config-icon">
                    <Gift size={22} strokeWidth={1.5} />
                  </span>
                  <span className="inv-config-title">
                    <strong>{p.title}</strong>
                    <small>{p.subtitle || "Paquete del vivero"}</small>
                  </span>
                  <ChevronDown className="inv-chevron" size={16} />
                  <span className="inv-config-bottom">
                    <span
                      className={`inv-badge ${p.active && p.stock > 0 ? "available" : "low"}`}
                    >
                      {!p.active
                        ? "Sin publicar"
                        : p.stock === 0
                          ? "Sin existencias"
                          : `${p.stock} disponibles`}
                    </span>
                    <strong>
                      {money(p.promotionPrice ?? p.basePrice)}
                      {p.promotionPrice !== null && (
                        <small>
                          <del>{money(p.basePrice)}</del> <Tag size={10} />{" "}
                          Promoción
                        </small>
                      )}
                    </strong>
                  </span>
                </summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!photoBusy) save(`/admin/packages/${p.id}`, p);
                  }}
                >
                  <div className="inv-form-grid">
                    {[
                      ["title", "Nombre del paquete"],
                      ["subtitle", "Subtítulo"],
                    ].map(([key, label]) => (
                      <label key={key}>
                        {label}
                        <input
                          required={key === "title"}
                          maxLength={150}
                          value={p[key]}
                          onChange={(e) =>
                            edit("packages", i, key, e.target.value)
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <label>
                    Foto del paquete
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || photoBusy}
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        setPhotoBusy(true);
                        setError("");
                        try {
                          edit("packages", i, "image", await preparePackagePhoto(file));
                        } catch (err) {
                          setError(err.message || "No se pudo preparar la foto.");
                        } finally {
                          setPhotoBusy(false);
                        }
                      }}
                    />
                  </label>
                  {photoBusy && <p role="status">Preparando foto…</p>}
                  {p.image && (
                    <div>
                      <img src={p.image} alt="Vista previa del paquete" style={{ width: "min(100%, 18rem)", height: "auto", borderRadius: "0.5rem" }} />
                      <button type="button" disabled={busy || photoBusy}
                        onClick={() => edit("packages", i, "image", "")}>Quitar foto</button>
                    </div>
                  )}
                  <label>
                    Texto de la foto
                    <input maxLength={180} value={p.imageCaption || ""}
                      onChange={(e) => edit("packages", i, "imageCaption", e.target.value)} />
                  </label>
                  <label>
                    Contenido y descripción
                    <textarea
                      rows={3}
                      maxLength={4000}
                      value={p.description}
                      onChange={(e) =>
                        edit("packages", i, "description", e.target.value)
                      }
                    />
                  </label>
                  <label>
                    Cantidad de productos físicos dentro de este paquete
                    <input type="number" min="1" max="1000" step="1" required
                      value={p.logisticsUnits ?? 1}
                      onChange={(e) => edit("packages",i,"logisticsUnits",Number(e.target.value))}/>
                    <small>El sistema cuenta estas unidades para saber cuántas cajas de DHL o Correos se necesitan. Revisa el contenido real antes de activar envíos nacionales.</small>
                  </label>
                  <div className="inv-form-grid three">
                    {[
                      ["basePrice", "Precio normal · MXN"],
                      ["promotionPrice", "Precio promoción · MXN"],
                      ["stock", "Paquetes disponibles"],
                    ].map(([key, label]) => (
                      <label key={key}>
                        {label}
                        <input
                          required={key !== "promotionPrice"}
                          type="number"
                          min="0"
                          max={key === "promotionPrice" ? p.basePrice : 1000000}
                          step={key === "stock" ? 1 : ".01"}
                          value={p[key] ?? ""}
                          placeholder={
                            key === "promotionPrice"
                              ? "Sin promoción"
                              : undefined
                          }
                          onChange={(e) =>
                            edit(
                              "packages",
                              i,
                              key,
                              key === "promotionPrice" && e.target.value === ""
                                ? null
                                : Number(e.target.value),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <p className="inv-form-hint">
                    Deja el precio de promoción vacío para usar el precio
                    normal.
                  </p>
                  <fieldset className="inv-category-checks">
                    <legend>¿Qué contiene el paquete?</legend>
                    <p>
                      Selecciona todas las categorías para ofrecer envíos
                      compatibles.
                    </p>
                    {families.map(([id, label]) => (
                      <label key={id}>
                        <input
                          type="checkbox"
                          checked={p.families.includes(id)}
                          onChange={(e) =>
                            edit(
                              "packages",
                              i,
                              "families",
                              e.target.checked
                                ? [...p.families, id]
                                : p.families.filter((f) => f !== id),
                            )
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </fieldset>
                  <label className="inv-toggle-row">
                    <span>
                      <strong>Publicado en la tienda</strong>
                      <small>Los clientes podrán verlo en promociones.</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={p.active}
                      onChange={(e) =>
                        edit("packages", i, "active", e.target.checked)
                      }
                    />
                  </label>
                  <button className="inv-primary-button" disabled={busy || photoBusy}>
                    <Save size={14} />
                    Guardar paquete
                  </button>
                </form>
              </details>
            ))}
          </div>
        </>
      ) : (
        <form
          className="inv-policies-form"
          onSubmit={(e) => {
            e.preventDefault();
            save("/admin/settings", data.settings);
          }}
        >
          <div className="inv-policies-main">
            <fieldset className="inv-settings-card">
              <legend>
                <Store size={17} /> Responsable y contacto
              </legend>
              <p>
                Estos datos aparecen en la sección «Responsable y contacto»
                al abrir «Compra con información clara». También se utilizan
                para la atención al cliente y las políticas publicadas.
              </p>
              {[
                ["sellerName", "Nombre comercial"],
                ["sellerLegalName", "Nombre legal del responsable"],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    id={"policy-contact-" + key}
                    required={key === "sellerName"}
                    maxLength={2000}
                    value={data.settings[key]}
                    onChange={(e) => setting(key, e.target.value)}
                  />
                </label>
              ))}
              <label>
                Domicilio del responsable
                <textarea
                  id="policy-contact-sellerAddress"
                  rows={2}
                  maxLength={2000}
                  value={data.settings.sellerAddress}
                  onChange={(e) => setting("sellerAddress", e.target.value)}
                />
              </label>
              <div className="inv-form-grid">
                <label>
                  Correo de atención
                  <input
                    id="policy-contact-contactEmail"
                    required
                    type="email"
                    value={data.settings.contactEmail}
                    onChange={(e) => setting("contactEmail", e.target.value)}
                  />
                </label>
                <label>
                  Teléfono
                  <input
                    id="policy-contact-contactPhone"
                    type="tel"
                    value={data.settings.contactPhone}
                    onChange={(e) => setting("contactPhone", e.target.value)}
                  />
                </label>
              </div>
            </fieldset>
            <PolicyContentEditor settings={data.settings} onChange={setting} />
            <div className="inv-settings-actions">
              <p>Revisa los textos y la vista previa. Al guardar, la nueva versión aparecerá en «Compra con información clara».</p>
              <button className="inv-primary-button" disabled={busy}>
                <Save size={15} />
                Guardar información
              </button>
            </div>
          </div>
          <aside className="inv-contact-preview">
            <p className="inv-eyebrow">ASÍ TE ENCONTRARÁN</p>
            <span className="inv-preview-brand">
              <Store size={28} strokeWidth={1.2} />
            </span>
            <h3>{data.settings.sellerName || "Tu vivero"}</h3>
            <p>{data.settings.sellerLegalName || "Nombre legal pendiente"}</p>
            <ul>
              <li>
                <MapPin size={16} />
                <span>
                  {data.settings.sellerAddress ||
                    "Completa el domicilio del responsable."}
                </span>
              </li>
              <li>
                <Mail size={16} />
                <span>
                  {data.settings.contactEmail ||
                    "Agrega tu correo de atención."}
                </span>
              </li>
              <li>
                <Phone size={16} />
                <span>
                  {data.settings.contactPhone || "Teléfono por completar"}
                </span>
              </li>
            </ul>
            <div className="inv-preview-status">
              <span
                className={`inv-badge ${data.paymentsEnabled ? "available" : "low"}`}
              >
                {data.paymentsEnabled
                  ? "Pagos configurados"
                  : "Pagos por configurar"}
              </span>
            </div>
            <div className="inv-policy-preview-link">
              <Eye size={14} />
              <PolicyLink>Consultar políticas publicadas</PolicyLink>
            </div>
            <small>
              Aquí ves los datos comerciales. Para revisar cada política,
              usa los cinco apartados editables y la vista previa de cada uno.
              Los cambios se publican al guardar información.
            </small>
          </aside>
        </form>
      )}
    </section>
  );
}
