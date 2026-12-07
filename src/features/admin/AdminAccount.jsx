import {useState} from "react";
import {api} from "../../api";
export default function AdminAccount({email,onLogout}) {
 const [address,setAddress]=useState(email||"");
 const [current,setCurrent]=useState("");
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function save(e){e.preventDefault();setError("");if(password!==confirm){setError("Las contraseñas no coinciden.");return;}if(!window.confirm("Se cerrarán tus sesiones. ¿Guardar cambios?"))return;setBusy(true);try{await api("/admin/account",{method:"PUT",body:{email:address,currentPassword:current,newPassword:password}});window.alert("Cambios guardados. Inicia sesión con tus credenciales actualizadas.");onLogout();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <section style={{maxWidth:680,padding:24,border:"1px solid #cbd5c8",borderRadius:12}}><h2>Seguridad de la cuenta</h2><p>Actualiza tus credenciales. Por seguridad se cerrarán todas tus sesiones al guardar.</p><form onSubmit={save} style={{display:"grid",gap:16}}>{[["Correo electrónico",address,setAddress,"email","email"],["Contraseña actual",current,setCurrent,"password","current-password"],["Nueva contraseña (opcional, mínimo 12 caracteres)",password,setPassword,"password","new-password"],["Confirmar nueva contraseña",confirm,setConfirm,"password","new-password"]].map(([label,value,set,type,auto],i)=><label key={label} style={{display:"grid",gap:6}}>{label}<input style={{padding:12,border:"1px solid #a5b4a8",borderRadius:6,background:"transparent",color:"inherit"}} type={type} autoComplete={auto} value={value} onChange={e=>set(e.target.value)} required={i<2} minLength={i>=2&&value?12:undefined}/></label>)}{error&&<p role="alert">{error}</p>}<button disabled={busy} style={{padding:12,background:"#24473b",color:"white",border:0,borderRadius:6}}>{busy?"Guardando…":"Guardar cambios"}</button></form><p>La verificación por correo y la autenticación de dos factores aún no están configuradas.</p></section>;
}