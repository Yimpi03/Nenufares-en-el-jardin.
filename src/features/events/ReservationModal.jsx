import {useState} from 'react';
import {X, CalendarDays, MapPin, Clock3, Ticket, ShieldCheck, CreditCard} from 'lucide-react';
import {api,updated} from '../../api';
import {useStore} from '../../commerce/useStore';
import './ReservationModal.css';
import Tickets from '../../commerce/Tickets';
import CatalogImage from '../../components/common/CatalogImage';
export default function ReservationModal({isOpen,onClose,event}){
 const {store} = useStore();
 const [tickets,setTickets]=useState(1);const [nombre,setNombre]=useState('');const [telefono,setTelefono]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [result,setResult]=useState(null);
 if(!isOpen||!event)return null;
 const close=()=>{if(busy)return;setTickets(1);setNombre('');setTelefono('');setResult(null);setError('');onClose();};
 const pay=async()=>{if(busy||!result?.id)return;setBusy(true);setError('');try{const path=store?.paymentProvider==='clip'?'/clip/checkout/reservation/':'/payments/reservation/';const payment=await api(path+result.id,{method:'POST'});if(!payment.url)throw new Error('No se recibió un enlace de pago.');window.location.assign(payment.url);}catch(e){setError(e.message);}finally{setBusy(false);}};
 const submit=async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{const r=await api('/reservations',{method:'POST',body:{eventId:event.id,tickets,nombre,telefono}});setResult(r);updated();}catch(e){setError(e.message);if(e.message.includes('sesión')){onClose();window.dispatchEvent(new CustomEvent('nenufares:auth-required'));}}finally{setBusy(false);}};
 const total = new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(result?.total ?? event.numericPrice*tickets);
 return <div className="res-modal-overlay"><div className="res-modal-container booking-redesign" role="dialog" aria-modal="true" aria-labelledby="booking-title">
 <button type="button" className="res-close-btn" aria-label="Cerrar reservación" disabled={busy} onClick={close}><X/></button>
 <aside className="res-info-side"><div className="booking-photo"><CatalogImage image={event.image} title={event.title} kind="event"/></div>
 <div className="booking-details"><span className="booking-kicker">EXPERIENCIAS · NENÚFARES</span><h2>{event.title}</h2>
 <p><CalendarDays size={19}/>{event.date||[event.day,event.month,event.year].join(' ')}</p><p><MapPin size={19}/>{event.location}</p><p><Clock3 size={19}/>{event.time}</p><p><Ticket size={19}/>{event.remaining??'Sin límite'} lugares disponibles</p>
 <div className="booking-unit"><small>Precio por entrada</small><strong>{event.price}</strong></div></div></aside>
 <div className="res-form-side"><span className="booking-kicker">{result?'PASO 2 · CONFIRMACIÓN':'PASO 1 · TUS ENTRADAS'}</span>
 {result?<div className="booking-confirm"><h2 id="booking-title">{result.paymentStatus==='approved'?'Reservación confirmada':'Completa tu compra'}</h2><p className="booking-folio">Folio: {result.id}</p>
 {result.paymentStatus==='approved'?<><p>Tus entradas están listas para guardar.</p><Tickets tokens={result.ticketIds||[]} event={result.event}/></>:<><p>Realiza el pago con tarjeta. Tus boletos QR estarán disponibles después de confirmar el pago.</p><div className="booking-total"><span>Total a pagar</span><strong>{total} MXN</strong></div>{error&&<p className="booking-error" role="alert">{error}</p>}<button type="button" className="btn-submit-reserva" disabled={busy||!store?.paymentsEnabled} onClick={pay}><CreditCard size={19}/>{busy?'Abriendo pago…':store?.paymentsEnabled?'Pagar con '+(store.paymentProvider==='clip'?'Clip':'Mercado Pago'):'Pago no disponible'}</button></>}
 <button className="booking-secondary" type="button" disabled={busy} onClick={close}>Cerrar</button></div>:
 <form className="res-form" onSubmit={submit}><h2 id="booking-title">Reserva tu lugar</h2><p>Completa los datos del titular. Usaremos el correo de tu cuenta.</p>
 {error&&<p className="booking-error" role="alert">{error}</p>}
 <div className="form-group"><label htmlFor="booking-name">Nombre completo del titular *</label><input id="booking-name" autoComplete="name" required maxLength={200} value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Nombre y apellidos"/></div>
 <div className="form-group"><label htmlFor="booking-phone">Teléfono de contacto (opcional)</label><input id="booking-phone" type="tel" autoComplete="tel" maxLength={40} value={telefono} onChange={e=>setTelefono(e.target.value)} placeholder="Para avisos sobre el evento"/></div>
 <div className="form-group"><label htmlFor="booking-count">Cantidad de boletos *</label><input id="booking-count" type="number" min={1} max={Math.min(100,event.remaining??100)} required value={tickets} onChange={e=>setTickets(Number(e.target.value))}/></div>
 <div className="booking-total"><span>Total · {tickets} boleto(s)</span><strong>{total} MXN</strong></div>
 <button className="btn-submit-reserva" disabled={busy||event.finished||event.remaining===0||!nombre.trim()}>{busy?'Registrando…':event.numericPrice===0?'Confirmar reservación':'Continuar al pago'}</button>
 <p className="booking-security"><ShieldCheck size={17}/> {event.numericPrice===0?'Entrada gratuita.':'Pago seguro. Recibe tus boletos QR al confirmar el pago.'}</p></form>}
 </div></div></div>;
}
