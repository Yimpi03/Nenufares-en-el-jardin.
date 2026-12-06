import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import Tickets from '../../commerce/Tickets';
import {
  X, MapPin, Package, Truck, CheckCircle2, Circle, Ticket,
  Pencil, Save, LogOut, CalendarDays, Clock3, AlertCircle, Trash2, Bell
} from 'lucide-react';
import { deliveryFilters, deliveryType, orderDeliveryMethods, orderMatchesDelivery,
  shipmentSteps, shipmentStage, shipmentStepLabel } from '../../../shared/delivery.js';
import './UserProfileModal.css';

const emptyAddress = { street: '', colony: '', city: '', zip: '' };
const isCanceled = (status) => status === 'Cancelado';
const isPaid = (order) => order.paymentStatus === 'approved';
const prettyDate = (date) => {
  if (!date) return 'Fecha por confirmar';
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? String(date) : d.toLocaleDateString('es-MX', {
    timeZone: 'America/Merida', day: 'numeric', month: 'long', year: 'numeric'
  });
};

export default function UserProfileModal({
  isOpen, onClose, userEmail, userName, onLogout, initialTab = 'orders'
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [address, setAddress] = useState(emptyAddress);
  const [tempAddress, setTempAddress] = useState(emptyAddress);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [ticketsByReservation, setTicketsByReservation] = useState({});
  const [expandedReservation, setExpandedReservation] = useState(null);
  const [reservationFilter, setReservationFilter] = useState('activas');
  const [deliveryFilter, setDeliveryFilter] = useState('all');
  const [notifications, setNotifications] = useState([]);

  const refreshData = useCallback(async () => {
    const [o, a, r, n] = await Promise.all([
      api('/orders'), api('/address'), api('/my-reservations'), api('/notifications')
    ]);
    setNotifications(Array.isArray(n) ? n : []);
    setOrders(Array.isArray(o) ? o : []);
    setReservations(Array.isArray(r) ? r : []);
    const nextAddress = { ...emptyAddress, ...(a || {}) };
    setAddress(nextAddress);
    setTempAddress(nextAddress);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setLoading(true);
    setError('');
    refreshData().catch(e => setError(e.message)).finally(() => setLoading(false));
    const onUpdate = () => refreshData().catch(e => setError(e.message));
    window.addEventListener('nenufares:updated', onUpdate);
    window.addEventListener('focus', onUpdate);
    const interval = window.setInterval(onUpdate, 45000);
    return () => {
      window.removeEventListener('nenufares:updated', onUpdate);
      window.removeEventListener('focus', onUpdate);
      window.clearInterval(interval);
    };
  }, [isOpen, initialTab, refreshData]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEscape);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const paidOrders = orders.filter(o => isPaid(o) || isCanceled(o.status));
  const unpaidOrders = orders.filter(o => !isPaid(o) && !isCanceled(o.status));
  const shownPaidOrders = paidOrders.filter(o => orderMatchesDelivery(o, deliveryFilter));
  const unreadNotifications = notifications.filter(n => !n.readAt).length;
  const readNotification = (notification) => run(async () => {
    if (!notification.readAt) {
      await api('/notifications/' + notification.id + '/read', { method: 'POST' });
      await refreshData();
      window.dispatchEvent(new Event('nenufares:updated'));
    }
  });

  const run = async (fn) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setError(e.message || 'No se pudo completar la operación.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAddress = (e) => {
    e.preventDefault();
    run(async () => {
      const saved = await api('/address', { method: 'PUT', body: tempAddress });
      setAddress({ ...emptyAddress, ...(saved || {}) });
      setIsEditingAddress(false);
      setNotice('Dirección guardada correctamente.');
    });
  };

  const pay = (kind, id) => run(async () => {
    const result = await api('/payments/' + kind + '/' + id, { method: 'POST' });
    window.location.assign(result.url);
  });

  const openTicket = (reservation) => run(async () => {
    if (expandedReservation === reservation.id) {
      setExpandedReservation(null);
      return;
    }
    if (ticketsByReservation[reservation.id]) {
      setExpandedReservation(reservation.id);
      return;
    }
    // The server stores only hashed QR tokens. Reissuing a token invalidates earlier
    // unused copies; keep issued ones in memory during this browsing session.
    const result = await api('/reservations/' + reservation.id + '/tickets', { method: 'POST' });
    if (!result.ticketIds?.length) {
      setNotice('No quedan boletos sin utilizar para esta reservación.');
      return;
    }
    setTicketsByReservation(prev => ({
      ...prev,
      [reservation.id]: { tokens: result.ticketIds, event: result.event }
    }));
    setExpandedReservation(reservation.id);
  });

  const hideOrder = (order) => {
    if (order.status !== 'Entregado') return;
    if (!window.confirm('¿Eliminar el pedido #' + order.id + ' de tu lista? Dejarás de verlo en tu cuenta. El negocio conservará el registro de compra.')) return;
    run(async () => {
      await api('/my-orders/' + order.id + '/hide', { method: 'POST' });
      await refreshData();
      setNotice('Pedido eliminado de tu lista.');
    });
  };

  const hideReservation = (reservation) => {
    const completed = Boolean(reservation.finalizado);
    const warning = completed
      ? '¿Eliminar esta reservación de tu lista? El negocio conservará el comprobante y el registro de accesos.'
      : 'Este evento todavía no ha finalizado. Si eliminas esta reservación de tu lista, dejarás de encontrar sus boletos QR en tu cuenta, pero seguirán siendo válidos. ¿Quieres continuar?';
    if (!window.confirm(warning)) return;
    run(async () => {
      await api('/my-reservations/' + reservation.id + '/hide', { method: 'POST' });
      setExpandedReservation(null);
      setTicketsByReservation(prev => {
        const next = { ...prev };
        delete next[reservation.id];
        return next;
      });
      await refreshData();
      setNotice('Reservación eliminada de tu lista.');
    });
  };

  const shownReservations = reservations.filter(r => reservationFilter === 'finalizadas' ? Boolean(r.finalizado) : !r.finalizado);

  const tabs = [
    { id: 'orders', label: 'Mis pedidos', Icon: Package },
    { id: 'notifications', label: 'Notificaciones', Icon: Bell },
    { id: 'address', label: 'Mis direcciones', Icon: MapPin },
    { id: 'reservations', label: 'Mis reservaciones', Icon: Ticket }
  ];

  return <div className="profile-overlay" role="presentation">
    <div className="profile-modal-content" role="dialog" aria-modal="true" aria-label="Mi cuenta">
      <button className="profile-close-btn" type="button" aria-label="Cerrar mi cuenta" onClick={onClose}>
        <X size={22} />
      </button>

      <header className="profile-page-header">
        <p className="profile-kicker">NENÚFARES EN EL JARDÍN</p>
        <h1>Hola, {userName || userEmail?.split('@')[0] || 'cliente'}</h1>
        <p className="profile-account-caption">Cuenta de cliente</p>
      </header>

      <div className="profile-layout">
        <aside className="profile-sidebar" aria-label="Opciones de mi cuenta">
          <p className="profile-sidebar-kicker">Tu espacio</p>
          <nav className="profile-tabs" aria-label="Navegación de la cuenta">
            {tabs.map(({ id, label, Icon }) => <button
              type="button"
              key={id}
              className={'profile-tab-btn' + (activeTab === id ? ' active' : '')}
              onClick={() => { setActiveTab(id); setError(''); setNotice(''); }}
              aria-current={activeTab === id ? 'page' : undefined}
            ><Icon size={19}/>{label}{id === 'notifications' && unreadNotifications > 0 && <span className="profile-tab-unread" aria-label={String(unreadNotifications) + ' avisos nuevos'}>{unreadNotifications}</span>}</button>)}
          </nav>
          <button type="button" className="btn-logout-header" onClick={() => { onLogout?.(); onClose(); }}>
            <LogOut size={18}/> Cerrar sesión
          </button>
        </aside>

        <main className="profile-main">
          {loading && <p className="profile-inline-notice" role="status">Cargando información de tu cuenta…</p>}
          {error && <p className="profile-error" role="alert">{error}</p>}
          {notice && <p className="profile-inline-notice" role="status">{notice}</p>}

          {activeTab === 'orders' && <section className="profile-tab-pane" aria-label="Mis pedidos">
            <div className="profile-pane-header">
              <h2>Mis pedidos</h2>
              <p>Filtra por modalidad y consulta la recolección o las cuatro etapas de tus envíos. Los avisos importantes también aparecen en Notificaciones.</p>
            </div>
            <div className="profile-delivery-filters" aria-label="Filtrar pedidos por modalidad de entrega">
              {deliveryFilters.map(option => <button key={option.id} type="button" disabled={option.disabled}
                className={deliveryFilter === option.id ? 'selected' : ''}
                aria-pressed={deliveryFilter === option.id} onClick={() => setDeliveryFilter(option.id)}>
                {option.label}
              </button>)}
            </div>
            {!loading && shownPaidOrders.length === 0 && <p className="profile-empty">
              {paidOrders.length ? 'No tienes pedidos en esta modalidad.' : 'Todavía no hay pedidos con pago confirmado.'}
            </p>}
            <div className="orders-list">
              {shownPaidOrders.map(order => {
                const canceled = isCanceled(order.status) || order.shippingCancelled === true;
                const items = Array.isArray(order.items) ? order.items : [];
                const methods = orderDeliveryMethods(order).filter(method => deliveryFilter === 'all' || deliveryType(method.id) === deliveryFilter);
                return <article className={'order-card' + (canceled ? ' order-card--cancelled' : '')} key={order.id}>
                  <div className="order-card-header">
                    <div><h3>Pedido #{order.id}</h3><span className="order-date">{order.date || prettyDate(order.purchasedAt)}</span></div>
                    <span className={'order-status-badge ' + (canceled ? 'status-cancelled' : 'status-1')}>
                      {canceled ? <AlertCircle size={16}/> : <Package size={16}/>}
                      {canceled ? (order.shippingCancelled ? 'Envío cancelado' : 'Pedido cancelado') : 'Pago confirmado'}
                    </span>
                  </div>
                  <div className="profile-product-list">
                    {items.map((item,index) => <div className="profile-product-line" key={(item.id || item.title || 'item') + '-' + index}>
                      <span>{item.title || 'Producto'}</span><strong>Cantidad: {item.quantity}</strong>
                    </div>)}
                  </div>
                  {canceled
                    ? <p className="profile-cancel-notice" role="status"><AlertCircle size={17}/>
                      {order.shippingCancelled
                        ? 'El administrador canceló la gestión del envío en la tienda. Esto no significa que el pago se haya reembolsado. Contacta al vivero para recibir información.'
                        : 'El pedido fue cancelado. Consulta con el vivero el proceso de reembolso, si corresponde.'}
                      </p>
                    : <div className="profile-fulfillment-list">
                      {methods.map(method => {
                        if (method.id === 'pickup') {
                          const pick = order.delivery?.pickup;
                          return <div className="profile-fulfillment-card" key={method.id}>
                            <div className="profile-fulfillment-heading"><MapPin size={18}/><strong>Recoger en sucursal</strong></div>
                            {pick?.collected
                              ? <p className="profile-delivery-complete"><CheckCircle2 size={17}/> Tu recolección fue completada.</p>
                              : pick?.pickupDate
                                ? <div className="profile-scheduled-pickup">
                                    <p className="profile-pickup-confirmed"><CheckCircle2 size={17}/> Fecha y hora asignadas por el vivero</p>
                                    <strong>{prettyDate(pick.pickupDate + 'T12:00:00-06:00')}</strong>
                                    <strong>{pick.pickupTime} h</strong>
                                    {pick.pickupNote && <p>{pick.pickupNote}</p>}
                                  </div>
                                : <div className="profile-pickup-pending">
                                    <Clock3 size={19}/>
                                    <div><strong>Fecha y hora por confirmar</strong>
                                      <p>El vivero puede tardar hasta 24 horas después de confirmar tu pago en asignar la fecha y hora de recolección de tus peces. Revísalas aquí y en Notificaciones.</p>
                                    </div>
                                  </div>}
                          </div>;
                        }
                        if (method.id === 'air') return <div className="profile-fulfillment-card" key={method.id}>
                          <p className="profile-pickup-pending">El envío aéreo no está habilitado. Contacta al vivero si se trata de una compra anterior.</p>
                        </div>;
                        const stage = shipmentStage(order,method.id);
                        const current = shipmentSteps.findIndex(item => item.id === stage);
                        const local = deliveryType(method.id) === 'local';
                        const tracking = order.delivery?.shipments?.[method.id] || {};
                        return <div className="profile-fulfillment-card" key={method.id}>
                          <div className="profile-fulfillment-heading"><Truck size={18}/><strong>{method.label || (local ? 'Envío local' : 'Envío nacional')}</strong></div>
                          <p className="profile-shipping-stage">Estado: <strong>{shipmentStepLabel(stage,local)}</strong></p>
                          <div className="tracking-section" aria-label={'Seguimiento: ' + shipmentStepLabel(stage,local)}>
                            <div className="tracking-steps profile-four-steps">
                              {shipmentSteps.map((step,index) => <div className={'t-step' + (index <= current ? ' completed' : '')} key={step.id}>
                                <span>{index <= current ? <CheckCircle2 size={17}/> : <Circle size={15}/>}</span>
                                <small>{shipmentStepLabel(step.id,local)}</small>
                              </div>)}
                            </div>
                          </div>
                          {tracking.trackingNumber && !local && <p className="profile-tracking-number">Guía de seguimiento: <strong>{tracking.trackingNumber}</strong></p>}
                          {tracking.shippingNote && <p className="profile-shipping-note">{tracking.shippingNote}</p>}
                          {tracking.updatedAt && <p className="profile-tracking-updated">Actualizado: {new Date(tracking.updatedAt).toLocaleString('es-MX',{timeZone:'America/Merida'})}</p>}
                          {order.estimatedDelivery && <p className="profile-shipping-estimate">Entrega estimada: {order.estimatedDelivery.from} a {order.estimatedDelivery.to}. No es una fecha garantizada.</p>}
                        </div>;
                      })}
                    </div>}
                  {order.status === 'Entregado' && !order.shippingCancelled && <div className="profile-remove-row">
                    <button type="button" disabled={busy} className="profile-remove-btn" onClick={() => hideOrder(order)}>
                      <Trash2 size={15}/> Eliminar de mis pedidos
                    </button>
                  </div>}
                </article>;
              })}
            </div>
            {!loading && unpaidOrders.length > 0 && <div className="profile-awaiting-payment">
              <h3>Compras por finalizar</h3>
              <p>Estas compras no tienen un pago confirmado, así que todavía no se programan ni se preparan.</p>
              {unpaidOrders.map(order => <div className="profile-awaiting-row" key={order.id}>
                <span>Compra #{order.id}</span>
                <button type="button" disabled={busy} onClick={() => pay('order',order.id)}>Completar pago</button>
              </div>)}
            </div>}
          </section>}

          {activeTab === 'notifications' && <section className="profile-tab-pane" aria-label="Notificaciones">
            <div className="profile-pane-header">
              <h2>Notificaciones {unreadNotifications > 0 && <span className="profile-notification-count">{unreadNotifications} nuevas</span>}</h2>
              <p>Te avisaremos aquí cuando el vivero programe una recolección o actualice tus envíos. Los avisos se conservan en tu cuenta, aunque cierres la página.</p>
            </div>
            {!loading && notifications.length === 0 && <p className="profile-empty">Todavía no tienes notificaciones de tus pedidos.</p>}
            <div className="profile-notifications-list">
              {notifications.map(n => <article className={'profile-notification' + (!n.readAt ? ' unread' : '')} key={n.id}>
                <div className="profile-notification-icon"><Bell size={18}/></div>
                <div className="profile-notification-content">
                  <h3>{n.title}</h3>
                  <p>{n.message}</p>
                  <small>{new Date(n.createdAt).toLocaleString('es-MX',{timeZone:'America/Merida'})}</small>
                  <div className="profile-notification-actions">
                    {!n.readAt && <button type="button" disabled={busy} onClick={() => readNotification(n)}>Marcar como leída</button>}
                    {n.orderId && <button type="button" onClick={() => { setDeliveryFilter('all');setActiveTab('orders'); }}>Ver mis pedidos</button>}
                  </div>
                </div>
              </article>)}
            </div>
          </section>}

          {activeTab === 'reservations' && <section className="profile-tab-pane" aria-label="Mis reservaciones">
            <div className="profile-pane-header">
              <h2>Mis reservaciones</h2>
              <p>Consulta tus eventos o talleres y guarda los boletos QR.</p>
            </div>
            <div className="profile-history-filters" aria-label="Filtrar reservaciones">
              <button type="button" className={reservationFilter === 'activas' ? 'selected' : ''} aria-pressed={reservationFilter === 'activas'} onClick={() => setReservationFilter('activas')}>Activas</button>
              <button type="button" className={reservationFilter === 'finalizadas' ? 'selected' : ''} aria-pressed={reservationFilter === 'finalizadas'} onClick={() => setReservationFilter('finalizadas')}>Eventos finalizados</button>
            </div>
            {!loading && reservations.length === 0 && <p className="profile-empty">Todavía no tienes reservaciones de eventos o talleres.</p>}
            {!loading && reservations.length > 0 && shownReservations.length === 0 && <p className="profile-empty">No hay reservaciones en esta categoría.</p>}
            <div className="profile-reservations-list">
              {shownReservations.map(r => {
                const confirmed = r.estado === 'confirmada';
                const ticket = ticketsByReservation[r.id];
                const shown = expandedReservation === r.id && ticket;
                const allUsed = Number(r.usados) >= Number(r.lugares);
                return <article key={r.id} className="profile-reservation-card">
                  <div className="profile-reservation-top">
                    <span className="profile-event-kind">{r.tipo === 'TALLER' ? 'Taller' : 'Evento'}</span>
                    <span className={'profile-reservation-badge' + (r.finalizado ? ' finished' : confirmed ? ' confirmed' : '')}>{r.finalizado ? 'Evento finalizado' : confirmed ? 'Confirmada' : 'Por confirmar'}</span>
                  </div>
                  <h3>{r.titulo}</h3>
                  <div className="profile-reservation-info">
                    <p><CalendarDays size={16}/>{r.fecha || prettyDate(r.inicio)}</p>
                    <p><Clock3 size={16}/>{r.horario || 'Horario por confirmar'}</p>
                    <p><Ticket size={16}/>{r.lugares} {Number(r.lugares) === 1 ? 'entrada' : 'entradas'} · {r.usados} usadas</p>
                  </div>
                  {confirmed ? <div className="profile-reservation-actions">
                    <button type="button" disabled={busy || allUsed} onClick={() => openTicket(r)}>
                      <Ticket size={16}/>{shown ? 'Ocultar boletos QR' : ticket ? 'Ver boletos QR' : 'Obtener boletos QR'}
                    </button>
                    {allUsed && <span className="profile-reservation-muted">Todas las entradas ya fueron utilizadas.</span>}
                  </div> : <div className="profile-reservation-actions">
                    {Number(r.total) > 0 ? <button type="button" disabled={busy} onClick={() => pay('reservation', r.id)}>Completar pago de la reservación</button> : <span>Esperando confirmación del evento.</span>}
                  </div>}
                  <div className="profile-remove-row">
                    <button type="button" disabled={busy} className="profile-remove-btn" onClick={() => hideReservation(r)}>
                      <Trash2 size={15}/> Eliminar de mis reservaciones
                    </button>
                  </div>
                  {shown && <div className="profile-tickets-view">
                    <Tickets tokens={ticket.tokens} event={ticket.event || { title: r.titulo, time: r.horario, date: r.fecha, kind: r.tipo }} />
                  </div>}
                </article>;
              })}
            </div>
            {reservations.some(r => r.estado === 'confirmada' && !ticketsByReservation[r.id]) &&
              <p className="profile-ticket-hint">Al obtener un nuevo QR se invalidan los códigos anteriores que no se hayan utilizado. Guarda el PDF actualizado.</p>}
          </section>}

          {activeTab === 'address' && <section className="profile-tab-pane" aria-label="Mis direcciones">
            <div className="profile-pane-header">
              <h2>Mis direcciones</h2>
              <p>Administra tu dirección principal para las entregas.</p>
            </div>
            {!isEditingAddress ? <div className="address-display-box">
              <MapPin size={23} className="addr-pin-icon"/>
              <div className="profile-address-content">
                {Object.values(address).some(Boolean)
                  ? <><p><strong>Calle:</strong> {address.street || '—'}</p><p><strong>Colonia:</strong> {address.colony || '—'}</p><p><strong>Ciudad / Estado:</strong> {address.city || '—'}</p><p><strong>Código postal:</strong> {address.zip || '—'}</p></>
                  : <p>Aún no tienes una dirección guardada.</p>}
                <button type="button" className="btn-edit-address" onClick={() => { setTempAddress({ ...address }); setIsEditingAddress(true); }}>
                  <Pencil size={16}/> {Object.values(address).some(Boolean) ? 'Editar dirección' : 'Agregar dirección'}
                </button>
              </div>
            </div> : <form className="address-edit-form" onSubmit={handleSaveAddress}>
              <div className="addr-field"><label htmlFor="profile-street">Calle y número</label>
                <input id="profile-street" maxLength={200} required value={tempAddress.street} onChange={e => setTempAddress(prev => ({ ...prev, street: e.target.value }))}/></div>
              <div className="addr-field"><label htmlFor="profile-colony">Colonia</label>
                <input id="profile-colony" maxLength={200} required value={tempAddress.colony} onChange={e => setTempAddress(prev => ({ ...prev, colony: e.target.value }))}/></div>
              <div className="addr-row-double">
                <div className="addr-field"><label htmlFor="profile-city">Ciudad y estado</label>
                  <input id="profile-city" maxLength={200} required value={tempAddress.city} onChange={e => setTempAddress(prev => ({ ...prev, city: e.target.value }))}/></div>
                <div className="addr-field"><label htmlFor="profile-zip">Código postal</label>
                  <input id="profile-zip" maxLength={200} required value={tempAddress.zip} onChange={e => setTempAddress(prev => ({ ...prev, zip: e.target.value }))}/></div>
              </div>
              <div className="addr-buttons-row">
                <button type="button" className="btn-cancel-addr" onClick={() => setIsEditingAddress(false)}>Cancelar</button>
                <button type="submit" disabled={busy} className="btn-save-addr"><Save size={16}/> Guardar dirección</button>
              </div>
            </form>}
          </section>}
        </main>
      </div>
    </div>
  </div>;
}
