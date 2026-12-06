// Reglas compartidas entre las vistas de pedidos del cliente y del administrador.
// Los tipos provienen de los métodos realmente guardados al comprar.
export const deliveryFilters = [
  { id: "all", label: "Todos" },
  { id: "national", label: "Nacionales" },
  { id: "local", label: "Locales" },
  { id: "pickup", label: "Recoger en sucursal" },
  { id: "air", label: "Aéreo (deshabilitado)", disabled: true },
];

export const shipmentSteps = [
  { id: "preparando", label: "Preparando tu pedido" },
  { id: "paqueteria", label: "Entregado a paquetería" },
  { id: "camino", label: "En camino" },
  { id: "entregado", label: "Entregado" },
];

export function deliveryType(id) {
  if (id === "pickup") return "pickup";
  if (id === "local") return "local";
  if (id === "air") return "air";
  if (id === "national" || id?.startsWith("correos_") || id === "dhl") return "national";
  return "other";
}

export function orderDeliveryMethods(order) {
  if (Array.isArray(order?.shipping) && order.shipping.length) {
    return order.shipping.filter(method => method && typeof method.id === "string");
  }
  const legacy = String(order?.shippingType || "").split(",").map(x => x.trim()).filter(Boolean);
  return legacy.map(id => ({
    id,
    label: id === "pickup" ? "Recoger en sucursal" : id === "local" ? "Envío local" :
      id === "air" ? "Envío aéreo" : "Envío nacional",
    carrier: "",
  }));
}

export function orderMatchesDelivery(order, filter) {
  return filter === "all" || orderDeliveryMethods(order).some(method => deliveryType(method.id) === filter);
}

export function shipmentStage(order, methodId) {
  const stored = order?.delivery?.shipments?.[methodId]?.stage;
  if (shipmentSteps.some(step => step.id === stored)) return stored;
  // Una entrega distinta del mismo pedido no debe adelantar este transportista:
  // si ya existe seguimiento individual, lo aún no actualizado sigue en preparación.
  if (order?.delivery?.shipments && Object.keys(order.delivery.shipments).length)
    return "preparando";
  // El historial anterior no tenía cuatro pasos. Conservamos una visualización
  // compatible sin alterar el estado o la fecha de pedidos previos.
  if (order?.status === "Entregado") return "entregado";
  if (order?.status === "Enviado" || order?.status === "En camino") return "paqueteria";
  return "preparando";
}

export function shipmentStepLabel(step, local = false) {
  return step === "paqueteria" && local ? "Entregado al repartidor" :
    shipmentSteps.find(item => item.id === step)?.label || "Preparando tu pedido";
}
