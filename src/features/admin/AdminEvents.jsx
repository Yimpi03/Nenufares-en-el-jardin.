import { useState } from 'react';
import { Trash2, Edit3, Plus, X, Calendar, MapPin, Image as ImageIcon } from 'lucide-react';
import './AdminEvents.css';
import {prepareBrandLogo} from '../../commerce/prepareBrandLogo';
const months=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
const dateInput=ev=> /^\d{4}-\d{2}-\d{2}$/.test(ev.date||'')?ev.date: ev.year&&months.includes(ev.month)&&ev.day?`${ev.year}-${String(months.indexOf(ev.month)+1).padStart(2,'0')}-${String(ev.day).padStart(2,'0')}`:'';

const AdminEvents = ({ eventsData, setEventsData }) => {
  const [formData, setFormData] = useState({
    title: '', 
    date: '', 
    time: '', 
    location: '', 
    price: '', 
    capacity: '', 
    description: '', 
    image: '',
    badge: 'TALLER',
    day: '25',
    month: 'OCT',
    year: '2026'
  });

  const [imageError,setImageError]=useState('');
  const [uploading,setUploading]=useState(false);
  const [editingId, setEditingId] = useState(null);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleOpenEdit = (ev) => {
    setEditingId(ev.id);
    setFormData({
      title: ev.title || '',
      date: dateInput(ev),
      startTime: ev.startTime || ev.time?.match(/\d{2}:\d{2}/)?.[0] || '',
      endTime: ev.endTime || ev.time?.match(/\d{2}:\d{2}/g)?.[1] || '',
      time: ev.time || '',
      location: ev.location || '',
      price: ev.numericPrice ?? (typeof ev.price === 'string' ? ev.price.replace(' MXN', '').replace('$', '') : (ev.price || '')),
      capacity: ev.capacity || '',
      description: ev.description || '',
      image: ev.image || '',
      badge: ev.badge || 'TALLER',
      day: ev.day || '25',
      month: ev.month || 'OCT',
      year: ev.year || '2026'
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({
      title: '', date: '', time: '', location: '', price: '', capacity: '', description: '', image: '',
      badge: 'TALLER', day: '25', month: 'OCT', year: '2026'
    });
  };

  const handleSaveEvent = (e) => {
    e.preventDefault();

    if(!formData.startTime || !formData.endTime || formData.endTime<=formData.startTime){setImageError('La hora final debe ser posterior a la inicial.');return;}
    setImageError('');
    const [year,month,day]=formData.date.split('-');
    const formattedPrice = String(formData.price).startsWith('$') 
      ? formData.price 
      : (formData.price === 'Gratis' || formData.price === '0' ? 'Gratis' : `$${formData.price} MXN`);

    const eventPayload = {
      id: editingId ? editingId : Date.now(),
      ...formData,
      day, month:months[Number(month)-1], year,
      time:formData.startTime+' – '+formData.endTime+' hrs',
      price: formattedPrice,
      numericPrice: formData.price === 'Gratis' ? 0 : Number(formData.price) || 0,
      capacity: Number(formData.capacity) || 15,
      image: formData.image || 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?q=80&w=800&auto=format&fit=crop'
    };

    if (editingId) {
      const updatedEvents = eventsData.map(ev => ev.id === editingId ? eventPayload : ev);
      setEventsData(updatedEvents);
      setEditingId(null);
    } else {
      const updatedEvents = [...eventsData, eventPayload];
      setEventsData(updatedEvents);
    }

    setFormData({
      title: '', date: '', time: '', location: '', price: '', capacity: '', description: '', image: '',
      badge: 'TALLER', day: '25', month: 'OCT', year: '2026'
    });
  };

  const handleDelete = (id) => {
    const updatedEvents = eventsData.filter(event => event.id !== id);
    setEventsData(updatedEvents);
    if (editingId === id) handleCancelEdit();
  };

  return (
    <div className="admin-events-wrapper">
      <div className="admin-page-header">
        <span className="admin-kicker">PUBLICACIÓN Y CONTROL</span>
        <h1 className="admin-title">
          Gestión de <span className="italic-pink">Eventos</span>
        </h1>
      </div>

      <div className="admin-events-grid-container">
        {/* COLUMNA IZQUIERDA: FORMULARIO */}
        <div className="admin-card-box">
          <div className="form-header-row">
            <h3>{editingId ? 'Editar Evento' : 'Publicar Nuevo Evento'}</h3>
            {editingId && (
              <button type="button" className="btn-cancel-edit" onClick={handleCancelEdit}>
                <X size={14} /> Cancelar
              </button>
            )}
          </div>

          <form onSubmit={handleSaveEvent} className="ae-form">
            <div className="ae-field">
              <label>Título del Evento</label>
              <input type="text" name="title" placeholder="Ej: Taller de Lotos" value={formData.title} onChange={handleChange} required />
            </div>
            
            <div className="ae-row">
              <div className="ae-field">
                <label>Fecha</label>
                <input type="date" name="date" value={formData.date} onChange={handleChange} required />
              </div>
              <div className="ae-field">
                <label>Hora de inicio</label><input type="time" name="startTime" value={formData.startTime||""} onChange={handleChange} required/><label>Hora de finalización</label><input type="time" name="endTime" value={formData.endTime||""} onChange={handleChange} required/>
              </div>
            </div>

            <div className="ae-row">
              <div className="ae-field">
                <label>Ubicación</label>
                <input type="text" name="location" placeholder="Ej: Vivero Pomuch" value={formData.location} onChange={handleChange} required />
              </div>
              <div className="ae-field">
                <label>Precio (MXN)</label>
                <input type="number" min="0" step="0.01" name="price" placeholder="0 para evento gratuito" value={formData.price} onChange={handleChange} required />
              </div>
            </div>

            <div className="ae-row">
              <div className="ae-field">
                <label>Cupo Máximo</label>
                <input type="number" min="1" step="1" name="capacity" placeholder="Ej: 15" value={formData.capacity} onChange={handleChange} required />
              </div>
              <div className="ae-field">
                <label>Categoría</label>
                <select name="badge" value={formData.badge} onChange={handleChange}><option>TALLER</option><option>EVENTO</option><option>EXHIBICIÓN</option></select>
              </div>
            </div>

            <div className="ae-field">
              <label>URL de Imagen</label>
              <div className="img-input-wrap">
                <input type="text" name="image" placeholder="https://..." value={formData.image.startsWith("data:")?"":formData.image} onChange={handleChange} />
                <ImageIcon size={16} className="img-ico" />
              </div>
            </div>

            <div className="ae-field">
              <label>Subir imagen desde el equipo</label><input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setUploading(true);setImageError('');try{const image=await prepareBrandLogo(file);setFormData(prev=>({...prev,image}));}catch(err){setImageError(err.message);}finally{setUploading(false);}}}/></div><div className="ae-field"><label>Descripción</label>
              <textarea name="description" placeholder="Detalles del evento..." value={formData.description} onChange={handleChange} required rows="3"></textarea>
            </div>
            
            {imageError&&<p role="alert">{imageError}</p>}
            <div className="ae-item-card">{formData.image&&<img className="ae-thumb" src={formData.image} alt="Vista previa"/>}<div className="ae-info"><strong>Vista previa: {formData.title||'Nuevo evento'}</strong><span>{formData.date} · {formData.startTime} – {formData.endTime}</span><span>{formData.location} · {Number(formData.price)===0?'Gratis':'{`ae-submit-btn ${editingId ? 'is-editing' : ''}`}>
              {editingId ? <><Edit3 size={16} /> Guardar Cambios</> : <><Plus size={16} /> Publicar Evento</>}
            </button>
          </form>
        </div>

        {/* COLUMNA DERECHA: LISTA DE EVENTOS */}
        <div className="admin-card-box">
          <h3>Eventos Registrados ({eventsData.length})</h3>
          
          <div className="ae-list-scroll">
            {eventsData.length === 0 ? (
              <p className="ae-empty">No hay eventos publicados.</p>
            ) : (
              eventsData.map(ev => (
                <div key={ev.id} className={`ae-item-card ${editingId === ev.id ? 'highlight-edit' : ''}`}>
                  <img src={ev.image} alt={ev.title} className="ae-thumb" />
                  <div className="ae-info">
                    <h4>{ev.title}</h4>
                    <span><Calendar size={11} /> {ev.date} · {ev.time}</span>
                    <span><MapPin size={11} /> {ev.location}</span>
                  </div>
                  <div className="ae-actions">
                    <button type="button" className="ae-btn-edit" onClick={() => handleOpenEdit(ev)} title="Editar">
                      <Edit3 size={14} />
                    </button>
                    <button type="button" className="ae-btn-delete" onClick={() => handleDelete(ev.id)} title="Eliminar">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminEvents;+formData.price+' MXN'}</span><span>{formData.capacity} lugares · {formData.badge}</span></div></div>
            <button disabled={uploading} type="submit" className={`ae-submit-btn ${editingId ? 'is-editing' : ''}`}>
              {editingId ? <><Edit3 size={16} /> Guardar Cambios</> : <><Plus size={16} /> Publicar Evento</>}
            </button>
          </form>
        </div>

        {/* COLUMNA DERECHA: LISTA DE EVENTOS */}
        <div className="admin-card-box">
          <h3>Eventos Registrados ({eventsData.length})</h3>
          
          <div className="ae-list-scroll">
            {eventsData.length === 0 ? (
              <p className="ae-empty">No hay eventos publicados.</p>
            ) : (
              eventsData.map(ev => (
                <div key={ev.id} className={`ae-item-card ${editingId === ev.id ? 'highlight-edit' : ''}`}>
                  <img src={ev.image} alt={ev.title} className="ae-thumb" />
                  <div className="ae-info">
                    <h4>{ev.title}</h4>
                    <span><Calendar size={11} /> {ev.date} · {ev.time}</span>
                    <span><MapPin size={11} /> {ev.location}</span>
                  </div>
                  <div className="ae-actions">
                    <button type="button" className="ae-btn-edit" onClick={() => handleOpenEdit(ev)} title="Editar">
                      <Edit3 size={14} />
                    </button>
                    <button type="button" className="ae-btn-delete" onClick={() => handleDelete(ev.id)} title="Eliminar">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminEvents;