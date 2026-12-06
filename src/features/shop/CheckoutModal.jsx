import { useEffect, useState } from "react";
import {
  ArrowRight, CalendarDays, CheckCircle2, Clock3, CreditCard,
  Info, MapPin, Package, ShieldCheck, Store, Truck, X,
} from "lucide-react";
import { api, updated } from "../../api";
import { useStore } from "../../commerce/useStore";
import { PolicyLink } from "../../commerce/Policies";
import { family, money, POLICY_VERSION } from "../../../shared/commerce";
import "./CheckoutModal.css";

const isNational = (id) => id === "national" || id === "correos_nacional";
const addressFields = [
  { id: "street", label: "Calle y número", hint: "Ej. Calle 10, número 125", required: true, full: true, autoComplete: "street-address" },
  { id: "colony", label: "Colonia", hint: "Ej. Centro", autoComplete: "address-level3" },
  { id: "city", label: "Ciudad / municipio", hint: "Ej. Mérida", required: true, autoComplete: "address-level2" },
  { id: "zipCode", label: "Código postal", hint: "5 dígitos", required: true, inputMode: "numeric", autoComplete: "postal-code" },
];
const initialAddress = () => ({
  street: "", colony: "", city: "", zipCode: "", phone: "",
});

function readableDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return date || "";
  return new Date(date + "T12:00:00Z").toLocaleDateString("es-MX", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
}

function MethodChoice({ method, selected, name, onChoose }) {
  const pickup = method.id === "pickup";
  const national = isNational(method.id);
  const Icon = pickup ? Store : Truck;
  const badge = pickup ? "Gratis" : national ? "Por caja" : "Tarifa fija";
  const subtitle = pickup
    ? "Solo peces · La fecha se programa después del pago"
    : national
      ? "Se calcula con las cajas necesarias del pedido"
      : "Una tarifa por viaje a la misma dirección";
  return (
    <label className={"checkout-method-option" + (selected ? " selected" : "")}>
      <input type="radio" name={name} value={method.id} checked={selected}
        onChange={() => onChoose(method.id)} />
      <span className="checkout-method-icon"><Icon size={19} strokeWidth={1.7}/></span>
      <span className="checkout-method-copy">
        <strong>{method.label}</strong>
        <small>{subtitle}</small>
      </span>
      <span className="checkout-method-aside">
        <span className={"checkout-method-badge" + (pickup ? " free" : "")}>{badge}</span>
        <strong>{pickup ? "Sin costo" : national ? "Desde " + money(method.cost) : money(method.cost)}</strong>
      </span>
    </label>
  );
}

export default function CheckoutModal({
  isOpen, onClose, cartItems = [], setCartItems,
}) {
  const { store } = useStore();
  const [address, setAddress] = useState(initialAddress),
    [quote, setQuote] = useState(null),
    [quoteLoading, setQuoteLoading] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [order, setOrder] = useState(null),
    [consent, setConsent] = useState(false),
    [key, setKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (!isOpen || !cartItems.length) return;
    let live = true;
    Promise.resolve().then(() => {
      if (live) {
        setQuote(null);
        setQuoteLoading(true);
        setError("");
      }
    });
    api("/quote", { method: "POST", body: { items: cartItems } })
      .then((q) => { if (live) setQuote(q); })
      .catch((e) => { if (live) setError(e.message); })
      .finally(() => { if (live) setQuoteLoading(false); });
    return () => { live = false; };
  }, [isOpen, cartItems]);

  if (!isOpen) return null;

  const onlyPickup = cartItems.length > 0 && cartItems.every((item) => item.shippingType === "pickup");
  const hasPickup = cartItems.some((item) => item.shippingType === "pickup");
  const hasDelivery = cartItems.some((item) => item.shippingType !== "pickup");
  const missingMethod = cartItems.some((item) => !item.shippingType);
  const costReady = Boolean(quote) && !quoteLoading && !missingMethod;
  const canSubmit = costReady && !busy && !quote.requiresQuote && consent;
  const shippingMethods = quote?.shipping || [];
  const estimated = quote?.estimatedDelivery;
  const changeMethod = (index, id) => {
    setQuote(null);
    setQuoteLoading(true);
    setError("");
    setCartItems((current) => current.map((item, n) =>
      n === index ? { ...item, shippingType: id } : item
    ));
  };
  const close = () => {
    if (busy) return;
    setOrder(null);
    setConsent(false);
    setQuote(null);
    setQuoteLoading(false);
    setError("");
    setAddress(initialAddress());
    setKey(crypto.randomUUID());
    onClose();
  };
  const openCardCheckout = async (orderId) => {
    // El servidor prepara el cobro con el importe almacenado del pedido.
    // Nunca solicitamos ni almacenamos números de tarjeta en esta web.
    const path = store?.paymentProvider === "clip" ? "/clip/checkout/order/" : "/payments/order/";
    const payment = await api(path + orderId, { method: "POST" });
    window.location.assign(payment.url);
  };
  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      await openCardCheckout(order.id);
    } catch (e) {
      setError("Tu pedido sigue registrado, pero no se pudo abrir el pago: " + e.message);
    } finally {
      setBusy(false);
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    try {
      const destination = onlyPickup ? { phone: address.phone.trim() } : {
        street: address.street.trim(),
        colony: address.colony.trim(),
        city: address.city.trim(),
        zipCode: address.zipCode.trim(),
        phone: address.phone.trim(),
      };
      const result = await api("/orders", {
        method: "POST",
        body: {
          items: cartItems, address: destination, acceptedTerms: consent,
          policyVersion: store?.policyVersion || POLICY_VERSION,
          checkoutKey: key,
        },
      });
      setOrder(result);
      setCartItems([]);
      updated();
      // Si el comercio está habilitado, continuar al pago con tarjeta en un
      // solo recorrido. Si el redireccionamiento falla, queda visible el folio
      // para reintentar sin registrar otro pedido ni descontar doble stock.
      if (store?.paymentsEnabled) {
        try {
          await openCardCheckout(result.id);
        } catch (paymentError) {
          setError("El pedido se registró, pero el pago no pudo abrirse. Puedes reintentarlo: " + paymentError.message);
        }
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="commerce-overlay checkout-flow-overlay">
      <section className="commerce-dialog checkout-revamp" role="dialog" aria-modal="true" aria-labelledby="checkout-flow-title">
        <button type="button" className="commerce-close checkout-close" onClick={close}
          disabled={busy} aria-label="Cerrar compra"><X size={22}/></button>

        {order ? (
          <div className="checkout-confirmation">
            <div className="checkout-confirmation-mark"><CheckCircle2 size={35}/></div>
            <span className="checkout-eyebrow">PEDIDO REGISTRADO</span>
            <h2 id="checkout-flow-title">Tu pedido #{order.id} está listo</h2>
            <p>Ya registramos tu compra. <strong>Aún no se ha realizado ningún cobro.</strong></p>
            <div className="checkout-confirmation-total">
              <span>Total de tu pedido</span><strong>{money(order.total)}</strong>
            </div>
            {order.shipping?.some((method) => method.id === "pickup") && (
              <div className="checkout-info-box pickup">
                <CalendarDays size={20}/>
                <div>
                  <strong>Recolección en sucursal</strong>
                  <p>Una vez confirmado el pago, el vivero puede tardar hasta <strong>24 horas</strong> en asignar tu fecha y hora. Consúltalas en <strong>Mi perfil → Mis pedidos</strong> cuando el vivero las haya asignado.</p>
                </div>
              </div>
            )}
            {error && <p className="checkout-error" role="alert">{error}</p>}
            {store?.paymentsEnabled ? (
              <button type="button" className="checkout-primary checkout-confirm-pay" disabled={busy} onClick={pay}>
                <CreditCard size={19}/>{busy ? "Abriendo pago…" : "Pagar con tarjeta de crédito o débito"}<ArrowRight size={18}/>
              </button>
            ) : (
              <div className="checkout-info-box neutral">
                <Info size={20}/>
                <p>El pago en línea todavía no está disponible. Tu pedido queda pendiente de pago y puedes consultarlo en tu perfil.</p>
              </div>
            )}
            <button type="button" className="checkout-secondary" onClick={close}>Volver a la tienda</button>
          </div>
        ) : (
          <form onSubmit={submit} className="checkout-flow-form">
            <header className="checkout-header">
              <span className="checkout-eyebrow">NENÚFARES EN EL JARDÍN · COMPRA SEGURA</span>
              <h2 id="checkout-flow-title">Finaliza tu compra</h2>
              <p>Revisa tus productos, elige cómo los recibirás y confirma tus datos antes de continuar al pago.</p>
            </header>

            <div className="checkout-layout">
              <div className="checkout-column checkout-column--left">
                <section className="checkout-card checkout-items-card" aria-labelledby="checkout-items-title">
                  <div className="checkout-card-heading">
                    <span className="checkout-heading-icon"><Package size={19}/></span>
                    <div><h3 id="checkout-items-title">Tu pedido</h3><p>Productos seleccionados</p></div>
                    <span className="checkout-count">{cartItems.reduce((sum, i) => sum + i.quantity, 0)} artículo(s)</span>
                  </div>
                  <div className="checkout-items-list">
                    {cartItems.map((item, index) => (
                      <div className="checkout-item" key={item.lineId || index}>
                        <span className="checkout-item-quantity">{item.quantity} ×</span>
                        <span className="checkout-item-name">{item.name || item.title || "Producto del vivero"}</span>
                        <strong>{money(costReady && quote.lines?.[index] ? quote.lines[index].amount : (Number(item.price) || 0) * item.quantity)}</strong>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="checkout-card" aria-labelledby="checkout-shipping-title">
                  <div className="checkout-card-heading">
                    <span className="checkout-heading-icon"><Truck size={19}/></span>
                    <div><h3 id="checkout-shipping-title">¿Cómo quieres recibirlo?</h3><p>Selecciona una opción disponible para cada producto</p></div>
                  </div>
                  <div className="checkout-method-groups">
                    {cartItems.map((item, index) => {
                      const categories = Array.isArray(item.families) && item.families.length
                        ? item.families : [family(item.category)];
                      const options = (store?.shipping || []).filter((method) =>
                        categories.every((category) => method.families.includes(category)) &&
                        !(String(item.id).startsWith("promo-") &&
                          (!Number.isSafeInteger(item.logisticsUnits) || item.logisticsUnits < 1) &&
                          isNational(method.id))
                      );
                      return (
                        <fieldset className="checkout-method-group" key={item.lineId || index}>
                          <legend>{item.quantity} × {item.name || item.title || "Producto"}</legend>
                          {options.length ? (
                            <div className="checkout-method-list">
                              {options.map((method) => (
                                <MethodChoice key={method.id} method={method}
                                  name={"delivery-method-" + index}
                                  selected={item.shippingType === method.id}
                                  onChoose={(id) => changeMethod(index, id)} />
                              ))}
                            </div>
                          ) : (
                            <p className="checkout-unavailable">No hay métodos de entrega configurados para este producto. Contacta al vivero.</p>
                          )}
                        </fieldset>
                      );
                    })}
                  </div>
                  {hasPickup && (
                    <div className="checkout-info-box pickup">
                      <Clock3 size={20}/>
                      <div>
                        <strong>Recoger en sucursal · Gratis</strong>
                        <p>Disponible únicamente para peces. Después de confirmar tu pago, el vivero tiene hasta <strong>24 horas para asignar la fecha y hora</strong> de recolección. Las consultarás en <strong>Mi perfil → Mis pedidos</strong> cuando estén confirmadas.</p>
                      </div>
                    </div>
                  )}
                </section>

                <section className="checkout-card checkout-totals-card" aria-labelledby="checkout-totals-title">
                  <h3 id="checkout-totals-title">Resumen del pago</h3>
                  <div className="checkout-money-row">
                    <span>Productos</span><strong>{costReady ? money(quote.subtotal) : "Calculando…"}</strong>
                  </div>
                  <div className="checkout-money-row">
                    <span>Envío</span>
                    <strong className={costReady && quote.shippingCost === 0 ? "checkout-free" : ""}>
                      {costReady ? quote.shippingCost === 0 ? "Gratis" : money(quote.shippingCost) : "Calculando…"}
                    </strong>
                  </div>
                  {costReady && shippingMethods.filter((m) => isNational(m.id)).map((m) => (
                    <div className="checkout-box-detail" key={m.id}>
                      {m.label}: {m.boxCount} {m.boxCount === 1 ? "caja" : "cajas"} × {money(m.unitCost)}
                    </div>
                  ))}
                  {costReady && shippingMethods.some((m) => m.id === "local") && (
                    <div className="checkout-box-detail">Entrega local: una tarifa por viaje a una misma dirección (sujeto a cobertura y capacidad).</div>
                  )}
                  <div className="checkout-money-total">
                    <span>Total a pagar</span>
                    <strong>{costReady && !quote.requiresQuote ? money(quote.total) : "—"}</strong>
                  </div>
                  <p className="checkout-money-note">El total incluye los productos y el costo de entrega seleccionado. No hay cargos ocultos.</p>
                </section>

                {costReady && hasDelivery && estimated && (
                  <div className="checkout-estimate">
                    <CalendarDays size={22}/>
                    <div>
                      <strong>Entrega estimada</strong>
                      <p>{readableDate(estimated.from)} – {readableDate(estimated.to)}</p>
                      <small>Calculada en días hábiles desde la confirmación del pago. Es aproximada y puede variar por la preparación y el transporte.</small>
                    </div>
                  </div>
                )}
              </div>

              <div className="checkout-column checkout-column--right">
                <section className="checkout-card checkout-address-card" aria-labelledby="checkout-address-title">
                  <div className="checkout-card-heading">
                    <span className="checkout-heading-icon">{onlyPickup ? <Store size={19}/> : <MapPin size={19}/>}</span>
                    <div>
                      <h3 id="checkout-address-title">{onlyPickup ? "Datos de recolección" : "¿Dónde entregamos tu pedido?"}</h3>
                      <p>{onlyPickup ? "Solo necesitamos tu teléfono de contacto" : "Comprueba los datos de la dirección de entrega"}</p>
                    </div>
                  </div>

                  {hasDelivery && (
                    <div className="checkout-fields">
                      {addressFields.map((field) => (
                        <label className={"checkout-field" + (field.full ? " full" : "")} key={field.id}>
                          <span>{field.label}{!field.required && <small> · opcional</small>}</span>
                          <input type="text" value={address[field.id]}
                            required={field.required}
                            autoComplete={field.autoComplete}
                            inputMode={field.inputMode}
                            maxLength={field.id === "zipCode" ? 5 : 200}
                            pattern={field.id === "zipCode" ? "[0-9]{5}" : undefined}
                            placeholder={field.hint}
                            onChange={(e) => setAddress((previous) => ({ ...previous, [field.id]: e.target.value }))}
                          />
                        </label>
                      ))}
                    </div>
                  )}
                  <label className="checkout-field full checkout-phone">
                    <span>Teléfono de contacto <small>· obligatorio</small></span>
                    <input type="tel" autoComplete="tel" inputMode="tel" required
                      maxLength={25} value={address.phone}
                      placeholder="Número para contactarte sobre tu pedido"
                      onChange={(e) => setAddress((previous) => ({ ...previous, phone: e.target.value }))}
                    />
                  </label>
                  {onlyPickup && (
                    <div className="checkout-info-box neutral">
                      <Info size={20}/>
                      <div><strong>No necesitas registrar una dirección.</strong>
                        <p>El vivero confirmará tu cita después del pago. Consulta tu fecha y hora en <strong>Mis pedidos</strong> antes de acudir.</p>
                      </div>
                    </div>
                  )}
                </section>

                <section className="checkout-card checkout-confirm-card" aria-labelledby="checkout-confirm-title">
                  <div className="checkout-card-heading">
                    <span className="checkout-heading-icon"><ShieldCheck size={19}/></span>
                    <div><h3 id="checkout-confirm-title">Antes de continuar</h3>
                      <p>Última revisión de tu compra</p></div>
                  </div>
                  <div className="checkout-checkpoints">
                    <p><CheckCircle2 size={17}/> Comprueba que tu teléfono {hasDelivery ? "y dirección sean correctos" : "sea correcto"}.</p>
                    <p><CheckCircle2 size={17}/> El resumen muestra el costo calculado para los métodos elegidos.</p>
                    <p><CheckCircle2 size={17}/> {hasDelivery ? "Las fechas de entrega son estimadas." : "La fecha y hora de recolección se asignarán después del pago."}</p>
                  </div>
                  <label className="checkout-consent">
                    <input type="checkbox" required checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}/>
                    <span>He leído y acepto los <PolicyLink/>.</span>
                  </label>
                  {quote?.requiresQuote && (
                    <div className="checkout-info-box neutral"><Info size={19}/>
                      <p>Este método todavía no tiene una tarifa confirmada. Elige otro método o contacta al vivero; no se ha realizado ningún cobro.</p>
                    </div>
                  )}
                  {error && <p className="checkout-error checkout-submit-error" role="alert">{error}</p>}
                  <button className="checkout-primary" type="submit" disabled={!canSubmit}>
                    <ShieldCheck size={19}/>{busy ? "Registrando tu pedido…" : store?.paymentsEnabled ? "Confirmar y pagar con tarjeta" : "Confirmar pedido"}
                    {!busy && <ArrowRight size={18}/>}
                  </button>
                  <div className="checkout-security-note"><ShieldCheck size={15}/>
                    <span>Tu pedido se registra primero y el pago se realiza en la plataforma segura de {store?.paymentProvider === "clip" ? "Clip" : "Mercado Pago"}. Aquí nunca solicitamos ni guardamos los números de tu tarjeta.</span>
                  </div>
                </section>
              </div>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
