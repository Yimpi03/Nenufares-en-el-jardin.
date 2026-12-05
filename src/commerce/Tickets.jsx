import { useEffect, useState } from "react";
import QRCode from "qrcode";

// Crea el PDF en el navegador sin servicios externos ni envío de los tokens QR.
function assemblePdf(jpegImages) {
  const encoder = new TextEncoder();
  const parts = [];
  let length = 0;
  const offsets = [0];
  const put = v => {
    const bytes = typeof v === "string" ? encoder.encode(v) : v;
    parts.push(bytes);
    length += bytes.length;
  };
  const obj = (id, contents) => {
    offsets[id] = length;
    put(`${id} 0 obj\n`);
    put(contents);
    put("\nendobj\n");
  };
  put("%PDF-1.4\n");
  const count = jpegImages.length;
  const pageIds = jpegImages.map((_, i) => 3 + 3 * i);
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Kids [${pageIds.map(id => id + " 0 R").join(" ")}] /Count ${count} >>`);
  for (let i = 0; i < count; i++) {
    const imageObj = pageIds[i] + 1;
    const streamObj = pageIds[i] + 2;
    const pageObj = pageIds[i];
    const { bytes, width, height } = jpegImages[i];
    const resourceName = "TicketImage" + i;
    obj(pageObj, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /${resourceName} ${imageObj} 0 R >> >> /Contents ${streamObj} 0 R >>`);
    offsets[imageObj] = length;
    put(`${imageObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
    put(bytes);
    put("\nendstream\nendobj\n");
    const command = `q\n595 0 0 842 0 0 cm\n/${resourceName} Do\nQ\n`;
    obj(streamObj, `<< /Length ${encoder.encode(command).length} >>\nstream\n${command}endstream`);
  }
  const xrefPos = length;
  const totalObjects = 2 + count * 3;
  put(`xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= totalObjects; i++) put(`${String(offsets[i]).padStart(10,"0")} 00000 n \n`);
  put(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

// Use the same complete ticket layout for PDF and PNG downloads.
function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || "").trim().split(/\\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width <= maxWidth) {
      line = trial;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (ctx.measureText(last + "…").width > maxWidth && last.length) last = last.slice(0, -1);
    kept[maxLines - 1] = last + "…";
    return kept;
  }
  return lines;
}
async function ticketCanvas(src, index, total, event = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1274;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar el boleto.");
  ctx.fillStyle = "#fffdf8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#143d34";
  ctx.fillRect(0, 0, canvas.width, 175);
  ctx.fillStyle = "#f3d28e";
  ctx.font = "bold 43px Georgia, serif";
  ctx.fillText("Nenúfares en el Jardín", 46, 78);
  ctx.fillStyle = "#ffffff";
  ctx.font = "24px sans-serif";
  ctx.fillText("BOLETO DE RESERVACIÓN", 47, 125);
  ctx.fillStyle = "#7d8d66";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(event.kind === "TALLER" ? "TALLER" : "EVENTO", 48, 224);
  const title = event.title || "Nombre del evento no disponible";
  ctx.fillStyle = "#183d33";
  ctx.font = "bold 35px Georgia, serif";
  let titleLines = wrapText(ctx, title, 805, 3);
  if (titleLines.length > 2) {
    ctx.font = "bold 30px Georgia, serif";
    titleLines = wrapText(ctx, title, 805, 3);
  }
  titleLines.forEach((line, n) => ctx.fillText(line, 47, 274 + n * 43));
  ctx.fillStyle = "#7a876f";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("HORARIO DEL EVENTO", 48, 448);
  ctx.fillStyle = "#163d30";
  ctx.font = "bold 30px sans-serif";
  const timeLines = wrapText(ctx, event.time || "Horario por confirmar", 805, 2);
  timeLines.forEach((line, n) => ctx.fillText(line, 48, 492 + n * 38));
  if (event.date) {
    ctx.fillStyle = "#758570";
    ctx.font = "22px sans-serif";
    ctx.fillText("Fecha: " + String(event.date).slice(0, 90), 48, 592);
  }
  ctx.fillStyle = "#d2dbcb";
  ctx.fillRect(48, 626, 804, 2);
  ctx.fillStyle = "#183d33";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(`Entrada ${index + 1} de ${total}`, 48, 684);
  const img = new Image();
  img.src = src;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });
  ctx.drawImage(img, 216, 698, 468, 468);
  ctx.fillStyle = "#65736b";
  ctx.font = "20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Presenta este QR para ingresar al evento o taller.", 450, 1204);
  ctx.fillText("Entrada personal y de un solo uso.", 450, 1236);
  return canvas;
}
async function ticketPdfImages(images, event) {
  const results = [];
  for (let i = 0; i < images.length; i++) {
    const canvas = await ticketCanvas(images[i], i, images.length, event);
    const base64 = canvas.toDataURL("image/jpeg", 0.92).split(",")[1];
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    results.push({ bytes, width: canvas.width, height: canvas.height });
  }
  return results;
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export default function Tickets({ tokens = [], event = null }) {
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const info = event || {};
  const eventTitle = info.title || "Nombre del evento no disponible";
  const eventTime = info.time || "Horario por confirmar";

  useEffect(() => {
    let live = true;
    setImages([]);
    Promise.all(tokens.map(t => QRCode.toDataURL(`NJ:${t}`, { width: 520, margin: 3 })))
      .then(a => { if (live) setImages(a); })
      .catch(() => { if (live) setError("No se pudieron generar los códigos QR."); });
    return () => { live = false; };
  }, [tokens]);

  const savePdf = async () => {
    setBusy(true);
    setError("");
    try {
      downloadBlob(assemblePdf(await ticketPdfImages(images, info)), "entradas-nenufares.pdf");
    } catch {
      setError("No se pudo descargar el PDF. Puedes guardar cada boleto en PNG.");
    } finally {
      setBusy(false);
    }
  };
  const saveImage = async (src, index) => {
    setBusy(true);
    setError("");
    try {
      const canvas = await ticketCanvas(src, index, images.length, info);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("No se pudo generar la imagen.");
      downloadBlob(blob, `entrada-nenufares-${index + 1}.png`);
    } catch {
      setError("No se pudo descargar la imagen del boleto.");
    } finally {
      setBusy(false);
    }
  };
  return <div className="nj-tickets-download">
    {images.length > 0 && <button type="button" disabled={busy} className="nj-ticket-pdf" onClick={savePdf}>
      {busy ? "Preparando boleto…" : "Descargar todas las entradas en PDF"}
    </button>}
    {error && <p role="alert" className="commerce-error">{error}</p>}
    <div className="nj-ticket-cards">
      {images.map((src, i) => <div key={tokens[i]} className="ticket-card">
        <div className="nj-ticket-details">
          <span className="nj-ticket-kind">{info.kind === "TALLER" ? "Taller" : "Evento"}</span>
          <h3>{eventTitle}</h3>
          <p><strong>Horario:</strong> {eventTime}</p>
          {info.date && <p><strong>Fecha:</strong> {info.date}</p>}
          <span>Entrada {i + 1} de {images.length}</span>
        </div>
        <img src={src} alt={`QR para ${eventTitle}, entrada ${i + 1}`} />
        <button type="button" className="nj-ticket-save-png" disabled={busy} onClick={() => saveImage(src, i)}>
          Descargar boleto PNG {i + 1}
        </button>
        <details><summary>Código para lector manual</summary><code>{tokens[i]}</code></details>
      </div>)}
    </div>
    <p>Guarda tus QR en privado. Son personales, de un solo uso y el lector del establecimiento comprobará su validez.</p>
  </div>;
}
