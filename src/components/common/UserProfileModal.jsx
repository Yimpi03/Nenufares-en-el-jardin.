import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import Tickets from '../../commerce/Tickets';
import {
  X, MapPin, Package, Truck, CheckCircle2, Circle, Ticket,
  Pencil, Save, LogOut, CalendarDays, Clock3, AlertCircle, Trash2
} from 'lucide-react';
import './UserProfileModal.css';

const emptyAddress = { street: '', colony: '', city: '', zip: '' };
const progressSteps = ['Preparación', 'En camino', 'Entregado'];

const getProgress = (status) => {
  if (status === 'Entregado') return 3;
  if (status === 'Enviado' || status === 'En camino') return 2;
  return 1;
};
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

  const refreshData = useCallback(async () => {
    const [o, a, r] = await Promise.all([
      api('/orders'), api('/address'), api('/my-reservations')
    ]);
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
    return () => window.removeEventListener('nenufares:updated', onUpdate);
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
            ><Icon size={19}/>{label}</button>)}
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
              <p>Consulta los productos de cada compra y el estado de su entrega.</p>
            </div>
            {!loading && paidOrders.length === 0 && <p className="profile-empty">Todavía no hay pedidos con pago confirmado.</p>}
            <div className="orders-list">
              {paidOrders.map(order => {
                const canceled = isCanceled(order.status) || order.shippingCancelled === true;
                const step = getProgress(order.status);
                const items = Array.isArray(order.items) ? order.items : [];
                return <article className={"order-card" + (canceled ? " order-card--cancelled" : "")} key={order.id}>
                  <div className="order-card-header">
                    <div><h3>Pedido #{order.id}</h3><span className="order-date">{order.date || prettyDate(order.purchasedAt)}</span></div>
                    <span className={'order-status-badge ' + (canceled ? 'status-cancelled' : 'status-' + step)}>
                      {canceled ? <AlertCircle size={16}/> : step === 2 ? <Truck size={16}/> : <CheckCircle2 size={16}/>}
                      {canceled ? (order.shippingCancelled ? 'Envío cancelado' : 'Pedido cancelado') : progressSteps[step - 1] === 'Preparación' ? 'En preparación' : progressSteps[step - 1]}
                    </span>
                  </div>
                  <div className="profile-product-list">
                    {items.map((item, index) => <div className="profile-product-line" key={(item.id || item.title || 'item') + '-' + index}>
                      <span>{item.title || 'Producto'}</span><strong>Cantidad: {item.quantity}</strong>
                    </div>)}
                  </div>
                  {canceled
                    ? <p className="profile-cancel-notice" role="status"><AlertCircle size={17}/> {order.shippingCancelled
                      ? 'El administrador canceló la gestión del envío en la tienda. Si el transportista ya recibió el paquete, contacta al negocio para confirmar su situación. Esta acción no realiza un reembolso.'
                      : 'El administrador canceló este pedido. Su envío no continuará. Si ya estaba pagado, consulta con el negocio el proceso de reembolso.'}</p>
                    : <div className="tracking-section" aria-label={'Estado de entrega: ' + progressSteps[step - 1]}>
                        <div className="tracking-steps">
                          {progressSteps.map((label, index) => {
                            const isDone = index + 1 <= step;
                            return <div className={'t-step' + (isDone ? ' completed' : '')} key={label}>
                              <span>{isDone ? <CheckCircle2 size={17}/> : <Circle size={15}/>}</span>
                              <small>{label}</small>
                            </div>;
                          })}
                        </div>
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
              <p>Estas compras aún no tienen un pago confirmado. No se muestran como pedidos en preparación.</p>
              {unpaidOrders.map(order => <div className="profile-awaiting-row" key={order.id}>
                <span>Compra #{order.id}</span>
                <button type="button" disabled={busy} onClick={() => pay('order', order.id)}>Completar pago</button>
              </div>)}
            </div>}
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
