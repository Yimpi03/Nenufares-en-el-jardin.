import { useState } from "react";
import { api, updated } from "../../api";
import { downloadWorkbook } from "./download-workbook";
import { money } from "../../../shared/commerce";
export default function AdminOrders({ ordersData = [] }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const change = async (id, status) => {
    setBusy(true);
    setError("");
    try {
      await api("/manage/orders", {
        method: "PUT",
        body: { upserts: [{ id, status }] },
      });
      updated();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const cancelShipment = async (id) => {
    if (!window.confirm("¿Cancelar el envío de este pedido? Esto NO genera un reembolso ni detiene automáticamente a un transportista externo.")) return;
    setBusy(true);
    setError("");
    try {
      await api("/admin/orders/" + id + "/cancel-shipment", { method: "POST" });
      updated();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const purchases = ordersData.filter(
    (order) => order.paymentStatus === "approved" && order.status !== "Cancelado",
  );
  const exportPurchases = () => {
    downloadWorkbook("compras-nenufares", [
      "Pedido", "Cliente", "Correo", "Teléfono", "Dirección", "Fecha",
      "Productos", "Total (MXN)", "Estado del pedido",
    ], purchases.map((order) => [
      order.id, order.customerName, order.customerEmail, order.address?.phone,
      Object.entries(order.address ?? {}).filter(([key, value]) => key !== "phone" && value)
        .map(([, value]) => value).join(", "),
      order.purchasedAt ? new Date(order.purchasedAt).toLocaleString("es-MX") : order.date,
      order.items.map((item) => `${item.quantity} × ${item.title}`).join(" | "),
      order.total, order.status,
    ]));
  };
  return (
    <section className="commerce-panel">
      <h2>Pedidos, pagos y entregas</h2>
      <p>
        El total incluye los envíos. Despacha únicamente pagos verificados. Un
        cambio de estado no genera reembolsos.
      </p>
      <button type="button" onClick={exportPurchases} disabled={!purchases.length}>
        Descargar compras en Excel
      </button>
      {error && (
        <p className="commerce-error" role="alert">
          {error}
        </p>
      )}
      {ordersData.length === 0 && <p>No hay pedidos.</p>}
      {ordersData.map((o) => (
        <fieldset key={o.id}>
          <legend>
            Pedido #{o.id} · {o.customerName} · {money(o.total)}
          </legend>
          <div className="commerce-grid">
            <div>
              <p>
                {o.customerEmail} · {o.address?.phone}
              </p>
              <p>
                Compra:{" "}
                {o.purchasedAt
                  ? new Date(o.purchasedAt).toLocaleString("es-MX")
                  : o.date}
              </p>
              <p>
                Pago: <strong>{o.paymentStatus || "pendiente"}</strong> ·{" "}
                {o.paymentId || "Sin comprobante de Mercado Pago"}
              </p>
              {o.items.map((l, i) => (
                <p key={i}>
                  {l.quantity} × {l.title} ·{" "}
                  {money(Number(l.price) * l.quantity)}
                </p>
              ))}
              <p>
                Productos: {money(o.subtotal ?? o.total)} · Envíos:{" "}
                {money(o.shippingCost)} · Total: {money(o.total)}
              </p>
            </div>
            <div>
              {o.shipping?.map((m) => (
                <p key={m.id}>
                  {m.label} · {m.carrier} · {money(m.cost)}
                </p>
              ))}
              <p>
                {o.address &&
                  Object.values(o.address).filter(Boolean).join(", ")}
              </p>
              {o.estimatedDelivery && (
                <p>
                  Entrega aproximada: {o.estimatedDelivery.from} a{" "}
                  {o.estimatedDelivery.to}. Contada desde pago confirmado.
                </p>
              )}
              <label>
                Estado
                <select
                  disabled={busy || o.status === "Cancelado" || o.shippingCancelled}
                  value={o.status}
                  onChange={(e) => change(o.id, e.target.value)}
                >
                  {[
                    "Pendiente",
                    "Procesando",
                    "Enviado",
                    "Entregado",
                    "Cancelado",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {o.shippingCancelled ? (
                <p role="status" style={{ color: "#aa302b", fontWeight: 700 }}>
                  Envío cancelado en el sistema. El pago no se ha modificado.
                </p>
              ) : o.paymentStatus === "approved" && !["Entregado", "Cancelado"].includes(o.status) ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => cancelShipment(o.id)}
                  style={{ background: "#8e3932", color: "white" }}
                >
                  Cancelar envío
                </button>
              ) : null}
            </div>
          </div>
        </fieldset>
      ))}
    </section>
  );
}
