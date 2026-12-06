import {useState} from 'react';
import {X} from 'lucide-react';
import {api,updated} from '../../api';
import {useStore} from '../../commerce/useStore';
import './ReservationModal.css';
import Tickets from '../../commerce/Tickets';
import CatalogImage from '../../components/common/CatalogImage';
export default function ReservationModal({isOpen,onClose,event}){
 const {store} = useStore();
 const [tickets,setTickets]=useState(1);const [nombre,setNombre]=useState('');const [telefono,setTelefono]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [result,setResult]=useState(null);
 if(!isOpen||!event)return null;
 const close=()=>{if(busy)return;setTickets(1);setResult(null);setError('');onClose();};
 const pay=async()=>{if(busy||!result?.id)return;setBusy(true);setError('');try{const path=store?.paymentProvider==='clip'?'/clip/checkout/reservation/':'/payments/reservation/';const payment=await api(path+result.id,{method:'POST'});if(!payment.url)throw new Error('No se recibió un enlace de pago.');window.location.assign(payment.url);}catch(e){setError(e.message);}finally{setBusy(false);}};
 const submit=async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{const r=await api('/reservations',{method:'POST',body:{eventId:event.id,tickets,nombre,telefono}});setResult(r);updated();}catch(e){setError(e.message);if(e.message.includes('sesión')){onClose();window.dispatchEvent(new CustomEvent('nenufares:auth-required'));}}finally{setBusy(false);}};
 return <div className="res-modal-overlay"><div className="res-modal-container"><button className="res-close-btn" disabled={busy} onClick={close}><X/></button><div className="res-info-side"><div className="ev-modal-img" style={{height:240}}><CatalogImage image={event.image} title={event.title} kind="event" /></div><h2>{event.title}</h2><p>{event.date||`${event.day} ${event.month} ${event.year}`}</p><p>{event.location}</p><p>{event.time}</p><p>{event.price}</p><p>Lugares disponibles: {event.remaining??'Entrada libre'}</p></div><div className="res-form-side">
 {result?<><h2>Reserva registrada</h2><p>Folio de reservación: <strong>{result.id}</strong></p>
 {result.paymentStatus === 'approved'
  ? <><p>Evento gratuito: tus entradas están listas para guardar.</p><Tickets tokens={result.ticketIds || []} event={result.event}/></>
  : <><p>Completa tu compra con tarjeta de crédito o débito. Tus boletos QR estarán disponibles cuando el servidor confirme el pago.</p>
      <p>Total: ${(event.numericPrice*tickets).toFixed(2)} MXN</p>
      {error&&<p role="alert">{error}</p>}
      <button type="button" className="btn-submit-reserva" disabled={busy||!store?.paymentsEnabled} onClick={pay}>{busy?'Abriendo pago…':store?.paymentsEnabled?'Pagar con '+(store.paymentProvider==='clip'?'Clip':'Mercado Pago'):'Pago no disponible'}</button></>}
 <button type="button" onClick={close}>Cerrar</button></>:
 <form className="res-form" onSubmit={submit}><h2>Reservar lugares</h2><p>Inicia sesión antes de reservar. Usaremos el correo de tu cuenta.</p>{error&&<p role="alert">{error}</p>}<div className="form-group"><label>Nombre del titular</label><input required maxLength={200} value={nombre} onChange={e=>setNombre(e.target.value)}/></div><div className="form-group"><label>Teléfono</label><input maxLength={40} value={telefono} onChange={e=>setTelefono(e.target.value)}/></div><div className="form-group"><label>Lugares</label><input type="number" min={1} max={Math.min(100,event.remaining??100)} required value={tickets} onChange={e=>setTickets(Number(e.target.value))}/></div><p>Total: ${(event.numericPrice*tickets).toFixed(2)} MXN</p><button className="btn-submit-reserva" disabled={busy||event.remaining===0}>{busy?'Guardando…':'Registrar reserva'}</button></form>}
 </div></div></div>;
}
