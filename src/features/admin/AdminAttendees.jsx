import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { api } from "../../api";
import { downloadWorkbook } from "./download-workbook";
import "./AdminAttendees.css";
const dateInCampeche = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Merida",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(date);
};

const ticketLabels = [
  ["Escaneado", "scannedCount"],
  ["Vigente", "validCount"],
  ["Evento finalizado (sin escanear)", "finishedCount"],
  ["Sin generar", "notIssuedCount"],
  ["Pendiente de pago", "pendingCount"],
];

const classForStatus = (status) => ({
  "Escaneado": "scanned",
  "Vigente": "valid",
  "Evento finalizado (sin escanear)": "expired",
  "Sin generar": "unissued",
  "Pendiente de pago": "pending",
}[status] || "neutral");

export default function AdminAttendees({ eventsData = [] }) {
  const [rows, setRows] = useState([]),
    [eventId, setEventId] = useState(""),
    [token, setToken] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [camera, setCamera] = useState(false),
    [busy, setBusy] = useState(false);
  const video = useRef(null),
    stream = useRef(null),
    frame = useRef(null),
    busyRef = useRef(false),
    eventRef = useRef(eventId),
    scanRef = useRef(null);
  useEffect(() => {
    eventRef.current = eventId;
  }, [eventId]);
  const refreshAttendees = useCallback(async () => {
    const data = await api("/attendees");
    setRows(Array.isArray(data) ? data : []);
  }, []);
  useEffect(() => {
    let live = true;
    const load = () => api("/attendees")
      .then((data) => { if (live) setRows(Array.isArray(data) ? data : []); })
      .catch((e) => { if (live) setError(e.message); });
    load();
    window.addEventListener("focus", load);
    return () => { live = false; window.removeEventListener("focus", load); };
  }, []);
  const stop = () => {
    if (frame.current) cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCamera(false);
  };
  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  const consume = async (raw) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    stop();
    const value = raw.trim().replace(/^NJ:/, "");
    try {
      const r = await api("/admin/tickets/consume", {
        method: "POST",
        body: { eventId: Number(eventRef.current), token: value },
      });
      setMessage(
        `Entrada ${r.ordinal} registrada: ${r.name} · ${r.event}. El QR ya no se puede reutilizar.`,
      );
      setToken("");
      // Actualiza los estados inmediatamente después de registrar el QR.
      try { await refreshAttendees(); }
      catch { setError("La entrada se registró, pero no se pudo actualizar la tabla. Usa Actualizar lista."); }
    } catch (e) {
      setError(e.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    scanRef.current = consume;
  });
  const start = async () => {
    if (!eventId) {
      setError("Selecciona el evento primero.");
      return;
    }
    setError("");
    setMessage("");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      stream.current = media;
      setCamera(true);
      setTimeout(() => {
        const v = video.current;
        if (!v) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        v.srcObject = media;
        v.play().catch(() => {});
        const canvas = document.createElement("canvas"),
          ctx = canvas.getContext("2d", { willReadFrequently: true });
        const tick = () => {
          if (!stream.current) return;
          if (v.readyState >= 2) {
            canvas.width = Math.min(v.videoWidth, 1000);
            canvas.height = Math.round(
              (v.videoHeight * canvas.width) / v.videoWidth,
            );
            if (canvas.width && canvas.height) {
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              const code = jsQR(
                ctx.getImageData(0, 0, canvas.width, canvas.height).data,
                canvas.width,
                canvas.height,
              );
              if (code && /^NJ:[a-f0-9]{64}$/.test(code.data)) {
                scanRef.current(code.data);
                return;
              }
            }
          }
          frame.current = requestAnimationFrame(tick);
        };
        tick();
      }, 100);
    } catch {
      setError(
        "No se pudo abrir la cámara. Permite su uso o utiliza un lector y pega el código.",
      );
      stop();
    }
  };
  const visibleAttendees = rows.filter(
    (row) => !eventId || String(row.eventId) === eventId,
  );
  const exportAttendees = () => {
    // Una fila por entrada física; cada QR puede haberse usado en un momento diferente.
    const lines = visibleAttendees.flatMap((row) => (row.tickets || []).map(ticket => [
      row.id,
      ticket.ordinal,
      row.name,
      row.email,
      row.phone,
      row.eventTitle,
      row.date,
      dateInCampeche(row.reservedAt),
      dateInCampeche(row.purchasedAt),
      row.paymentDateEstimated ? "Fecha aproximada del comprobante" :
        row.purchasedAt ? "Fecha confirmada" : "Sin confirmar",
      row.status === "confirmada" ? "Confirmado" : "Pendiente",
      ticket.status,
      dateInCampeche(ticket.scannedAt),
      row.places,
      row.totalPaid,
    ]));
    downloadWorkbook("asistentes-nenufares", [
      "Reservación", "Boleto número", "Cliente", "Correo", "Teléfono", "Evento",
      "Fecha del evento", "Fecha de reservación", "Fecha de compra/pago",
      "Referencia de fecha", "Estado del pago", "Estado del QR",
      "Fecha de escaneo", "Lugares reservados", "Pago",
    ], lines);
  };
  return (
    <section className="commerce-panel">
      <h2>Asistentes y control de entradas</h2>
      <p>
        El lector marca la entrada como utilizada. Una segunda lectura se
        rechaza. La reserva y el cupo quedan conservados para el historial.
      </p>
      <label>
        Evento que estás controlando
        <select
          value={eventId}
          disabled={camera || busy}
          onChange={(e) => setEventId(e.target.value)}
        >
          <option value="">Selecciona un evento</option>
          {eventsData.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </label>
      <div className="nj-attendees-actions">
        <button type="button" onClick={() => refreshAttendees().catch(e => setError(e.message))}>
          Actualizar lista
        </button>
        <button type="button" disabled={!visibleAttendees.length} onClick={exportAttendees}>
          Descargar asistentes en Excel
        </button>
      </div>
      <p>El Excel incluye una fila por boleto, con su fecha de compra o registro, estado del QR y fecha de escaneo. También incluye reservaciones pendientes, identificadas como tales.</p>
      {camera ? (
        <>
          <video ref={video} playsInline muted />
          <p>
            <button onClick={stop}>Detener cámara</button>
          </p>
        </>
      ) : (
        <button disabled={busy || !eventId} onClick={start}>
          Abrir cámara y registrar al escanear
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          consume(token);
        }}
      >
        <label>
          Código QR o lector de teclado
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="NJ:…"
            required
          />
        </label>
        <button disabled={busy || !eventId}>
          Validar y marcar entrada utilizada
        </button>
      </form>
      {error && (
        <p className="commerce-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="commerce-success" role="status">
          {message}
        </p>
      )}
      <div className="nj-attendees-table-wrap">
        <table className="nj-attendees-table">
          <thead>
            <tr>
              <th>Asistente</th>
              <th>Correo</th>
              <th>Evento</th>
              <th>Compra / registro</th>
              <th>Lugares</th>
              <th>Estado de boletos QR</th>
              <th>Pago</th>
            </tr>
          </thead>
          <tbody>
            {visibleAttendees.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.email}</td>
                <td>{r.eventTitle}</td>
                <td>
                  <time dateTime={r.purchasedAt || r.reservedAt}>
                    {dateInCampeche(r.purchasedAt || r.reservedAt)}
                  </time>
                  <small className="nj-attendees-date-note">
                    {r.purchasedAt
                      ? r.paymentDateEstimated ? "Referencia del comprobante" : "Compra confirmada / registro gratuito"
                      : "Reservación sin pago confirmado"}
                  </small>
                </td>
                <td>{r.places}</td>
                <td>
                  <div className="nj-attendees-badges">
                    {ticketLabels.filter(([, key]) => Number(r[key]) > 0).map(([label, key]) => (
                      <span key={key} className={`nj-qr-status nj-qr-status--${classForStatus(label)}`}>
                        {r[key]} {label.toLowerCase()}
                      </span>
                    ))}
                  </div>
                  <details className="nj-qr-details">
                    <summary>Ver estado de cada boleto</summary>
                    <ol>
                      {(r.tickets || []).map(ticket => (
                        <li key={ticket.ordinal}>
                          <strong>#{ticket.ordinal}</strong>
                          <span className={`nj-qr-status nj-qr-status--${classForStatus(ticket.status)}`}>
                            {ticket.status}
                          </span>
                          {ticket.scannedAt && <small>Escaneado: {dateInCampeche(ticket.scannedAt)}</small>}
                        </li>
                      ))}
                    </ol>
                  </details>
                </td>
                <td>{r.totalPaid}</td>
              </tr>
            ))}
            {visibleAttendees.length === 0 && <tr><td colSpan={7}>No hay reservaciones para este evento.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
