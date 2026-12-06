import { useState } from "react";
import { Bell, CalendarClock, CheckCircle2, Circle, Clock3, Package, Search, Truck } from "lucide-react";
import { api, updated } from "../../api";
import { downloadWorkbook } from "./download-workbook";
import { money } from "../../../shared/commerce";
import {
  deliveryFilters, deliveryType, orderDeliveryMethods, orderMatchesDelivery,
  shipmentSteps, shipmentStage, shipmentStepLabel,
} from "../../../shared/delivery.js";
import "./AdminOrders.css";

function PickupEditor({ order, disabled, onSave }) {
  const existing = order.delivery?.pickup || {};
  const [date, setDate] = useState(existing.pickupDate || "");
  const [time, setTime] = useState(existing.pickupTime || "");
  const [note, setNote] = useState(existing.pickupNote || "");
  const completed = Boolean(existing.collected);
  const schedule = { methodId: "pickup", pickupDate: date, pickupTime: time, pickupNote: note };
  return <div className="delivery-editor">
    <div className="delivery-editor-heading"><CalendarClock size={18}/>
      <strong>Programar recolección en sucursal</strong>
    </div>
    {completed
      ? <p className="delivery-done"><CheckCircle2 size={17}/> El cliente ya recogió sus productos.</p>
      : existing.pickupDate
        ? <p className="delivery-current">Fecha asignada: <strong>{existing.pickupDate} a las {existing.pickupTime} h</strong></p>
        : <p className="delivery-attention">Pendiente de programar. El cliente fue informado de que la asignación puede tardar hasta 24 horas después del pago.</p>}
    <form onSubmit={e => { e.preventDefault(); onSave(order.id, { ...schedule, collected: false }); }} className="delivery-editor-form">
      <div className="delivery-field-row">
        <label>Fecha de recolección
          <input type="date" required value={date} onChange={e => setDate(e.target.value)} disabled={disabled || completed}/>
        </label>
        <label>Hora de recolección
          <input type="time" required value={time} onChange={e => setTime(e.target.value)} disabled={disabled || completed}/>
        </label>
      </div>
      <label>Indicaciones para el cliente (opcional)
        <textarea rows={2} maxLength={500} value={note} onChange={e => setNote(e.target.value)}
          placeholder="Ej. Presentar folio de compra y acudir al área de atención." disabled={disabled || completed}/>
      </label>
      {!completed && <button type="submit" disabled={disabled || !date || !time}>
        <Bell size={15}/> Guardar fecha y notificar al cliente
      </button>}
    </form>
    {!completed && existing.pickupDate && <button type="button" className="delivery-complete-btn"
      disabled={disabled} onClick={() => {
        if (window.confirm("¿Confirmar que el cliente ya recogió los productos del pedido?"))
          onSave(order.id, { ...schedule, collected: true });
      }}><CheckCircle2 size={15}/> Confirmar que ya recogió</button>}
  </div>;
}

function ShipmentEditor({ order, method, disabled, onSave }) {
  const saved = order.delivery?.shipments?.[method.id] || {};
  const currentStage = shipmentStage(order, method.id);
  const [stage, setStage] = useState(currentStage);
  const [trackingNumber, setTrackingNumber] = useState(saved.trackingNumber || "");
  const [shippingNote, setShippingNote] = useState(saved.shippingNote || "");
  const local = deliveryType(method.id) === "local";
  const currentIndex = shipmentSteps.findIndex(step => step.id === currentStage);
  const completed = currentStage === "entregado";
  return <form className="delivery-editor" onSubmit={e => {
    e.preventDefault();
    onSave(order.id, { methodId: method.id, stage, trackingNumber, shippingNote });
  }}>
    <div className="delivery-editor-heading"><Truck size={18}/>
      <strong>{method.label || (local ? "Envío local" : "Envío nacional")}</strong>
    </div>
    <p className="delivery-current">Estado actual: <strong>{shipmentStepLabel(currentStage,local)}</strong></p>
    <label>Actualizar seguimiento
      <select value={stage} onChange={e => setStage(e.target.value)} disabled={disabled || completed}>
        {shipmentSteps.map((s,index) => <option key={s.id} value={s.id} disabled={index < currentIndex || index > currentIndex + 1}>
          {shipmentStepLabel(s.id,local)}
        </option>)}
      </select>
    </label>
    {!local && <label>Número de guía de {method.carrier || "la paquetería"} (opcional)
      <input maxLength={120} value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)}
        placeholder="Escribe la guía del transportista" disabled={disabled || completed}/>
    </label>}
    <label>Información adicional para el cliente (opcional)
      <textarea rows={2} maxLength={500} value={shippingNote} onChange={e => setShippingNote(e.target.value)}
        placeholder={local ? "Ej. El repartidor saldrá en el turno vespertino." : "Ej. Se entregó el paquete a la sucursal de paquetería."}
        disabled={disabled || completed}/>
    </label>
    {!completed && <button type="submit" disabled={disabled}><Bell size={15}/> Guardar actualización y notificar</button>}
    {completed && <p className="delivery-done"><CheckCircle2 size={16}/> Entrega confirmada.</p>}
  </form>;
}

export default function AdminOrders({ ordersData = [], initialFilter = "all" }) {
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [filter,setFilter] = useState(initialFilter);
  const [search,setSearch] = useState("");

  const updateDelivery = async (id, body) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const saved = await api("/admin/orders/" + id + "/delivery", {method:"POST",body});
      setNotice(saved.changed ? "Información guardada. Se creó un aviso en la cuenta del cliente." : "No hubo cambios que notificar.");
      updated();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const cancelShipment = async (id) => {
    if (!window.confirm("¿Cancelar el envío de este pedido? Esto NO genera un reembolso ni detiene automáticamente a un transportista externo.")) return;
    setBusy(true); setError("");
    try {
      await api("/admin/orders/" + id + "/cancel-shipment", { method: "POST" });
      updated();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const purchases = ordersData.filter(order => order.paymentStatus === "approved" && order.status !== "Cancelado");
  const pendingPickups = purchases.filter(order =>
    orderDeliveryMethods(order).some(m => m.id === "pickup") &&
    !order.delivery?.pickup?.pickupDate &&
    !order.shippingCancelled && order.status !== "Entregado").length;
  const filteredOrders = ordersData.filter(order =>
    orderMatchesDelivery(order,filter) &&
    (!search.trim() || [order.id,order.customerName,order.customerEmail].some(x =>
      String(x || "").toLowerCase().includes(search.trim().toLowerCase()))));
  const exportPurchases = () => {
    downloadWorkbook("compras-nenufares", [
      "Pedido","Cliente","Correo","Teléfono","Dirección","Fecha",
      "Productos","Total (MXN)","Estado del pedido"
    ], purchases.map(order => [
      order.id,order.customerName,order.customerEmail,order.address?.phone,
      Object.entries(order.address || {}).filter(([key,value]) => key !== "phone" && value).map(([,value]) => value).join(", "),
      order.purchasedAt ? new Date(order.purchasedAt).toLocaleString("es-MX") : order.date,
      order.items.map(item => String(item.quantity) + " × " + item.title).join(" | "),
      order.total,order.status,
    ]));
  };

  return <section className="commerce-panel admin-deliveries">
    <h2>Pedidos, pagos y entregas</h2>
    <p>Desde aquí confirmas la fecha de recolección, actualizas el seguimiento de las entregas y avisas al cliente dentro de su cuenta. No se envían correos ni se generan reembolsos automáticamente.</p>
    <div className="delivery-admin-summary">
      <div><strong>{ordersData.length}</strong><span>Pedidos registrados</span></div>
      <div><strong>{purchases.length}</strong><span>Pagos confirmados</span></div>
      <div className={pendingPickups ? "needs-attention" : ""}><strong>{pendingPickups}</strong><span>Recolecciones por programar</span></div>
    </div>
    <button type="button" onClick={exportPurchases} disabled={!purchases.length}>Descargar compras en Excel</button>
    <div className="delivery-admin-filters" aria-label="Filtrar pedidos por tipo de entrega">
      {deliveryFilters.map(option =>
        <button type="button" key={option.id} disabled={option.disabled}
          aria-pressed={filter === option.id} className={filter === option.id ? "active" : ""}
          onClick={() => setFilter(option.id)}>{option.label}
          {option.id === "pickup" && pendingPickups > 0 ? " (" + pendingPickups + " pendientes)" : ""}
        </button>
      )}
    </div>
    <label className="delivery-admin-search"><Search size={17}/>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por folio, cliente o correo" aria-label="Buscar pedidos"/>
    </label>
    {error && <p className="commerce-error" role="alert">{error}</p>}
    {notice && <p className="delivery-admin-success" role="status">{notice}</p>}
    {!filteredOrders.length && <p className="delivery-admin-empty">No hay pedidos para este filtro.</p>}
    {filteredOrders.map(order => {
      const methods = orderDeliveryMethods(order).filter(method => filter === "all" || deliveryType(method.id) === filter);
      const locked = busy || order.paymentStatus !== "approved" || order.status === "Cancelado" ||
        order.status === "Entregado" || Boolean(order.shippingCancelled);
      return <article className="delivery-order-card" key={order.id}>
        <div className="delivery-order-heading">
          <div><h3>Pedido #{order.id} · {order.customerName}</h3>
            <p>{order.customerEmail} · {order.address?.phone || "Sin teléfono"}</p></div>
          <div className="delivery-order-total"><strong>{money(order.total)}</strong>
            <span>{order.paymentStatus === "approved" ? "Pago confirmado" : "Pago pendiente"}</span></div>
        </div>
        <div className="delivery-order-details">
          <p>Compra: {order.purchasedAt ? new Date(order.purchasedAt).toLocaleString("es-MX") : order.date}</p>
          <p>{order.items.map(item => String(item.quantity) + " × " + item.title).join(" · ")}</p>
          <p>Productos: {money(order.subtotal ?? order.total)} · Envío: {money(order.shippingCost)} · Total: {money(order.total)}</p>
          {order.address && <p>Destino: {Object.values(order.address).filter(Boolean).join(", ")}</p>}
          {order.estimatedDelivery && !methods.every(method => method.id === "pickup") &&
            <p>Entrega aproximada: {order.estimatedDelivery.from} a {order.estimatedDelivery.to}</p>}
        </div>
        {order.paymentStatus !== "approved" && <p className="delivery-attention">Este pedido aún no tiene pago confirmado. No se puede programar ni despachar.</p>}
        {order.shippingCancelled && <p className="delivery-attention">El envío fue cancelado en el sistema; no significa que se haya reembolsado el pago.</p>}
        <div className="delivery-method-editors">
          {methods.map(method => <div key={method.id}>
            {method.id === "pickup"
              ? <PickupEditor key={order.delivery?.pickup?.updatedAt || "pending"} order={order} disabled={locked} onSave={updateDelivery}/>
              : method.id === "air"
                ? <p className="delivery-attention">Envío aéreo deshabilitado. Comunícate con el cliente para revisar este pedido anterior.</p>
                : <ShipmentEditor order={order} method={method} disabled={locked} onSave={updateDelivery}/>}
          </div>)}
        </div>
        {order.paymentStatus === "approved" && order.status !== "Entregado" && order.status !== "Cancelado" &&
          !order.shippingCancelled && <div className="delivery-cancel-row">
            <button type="button" disabled={busy} onClick={() => cancelShipment(order.id)}>Cancelar envío (sin reembolso)</button>
          </div>}
      </article>;
    })}
  </section>;
}
