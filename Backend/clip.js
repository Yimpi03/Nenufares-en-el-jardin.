
import process from "node:process";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { cents } from "../shared/commerce.js";

// Clip Checkout Redireccionado v2. Las claves solamente se usan en el servidor.
const API = "https://api.payclip.com/v2/checkout";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (message, status = 400) => Object.assign(new Error(message), { status });
const publicUrl = () => process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || "";
export const clipReady = () => Boolean(
  process.env.CLIP_API_KEY?.trim() &&
  process.env.CLIP_API_SECRET?.trim() &&
  /^https:\/\//.test(publicUrl())
);
const authHeaders = () => ({
  Authorization: "Basic " + Buffer.from(
    process.env.CLIP_API_KEY.trim() + ":" + process.env.CLIP_API_SECRET.trim()
  ).toString("base64"),
  Accept: "application/json",
  "Content-Type": "application/json",
});
const isCheckoutUrl = (value) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && (
      host === "payclip.com" || host.endsWith(".payclip.com") ||
      host === "clip.mx" || host.endsWith(".clip.mx")
    );
  } catch { return false; }
};
const acceptableKind = (kind, id) => (kind === "order" && /^[1-9]\d{0,17}$/.test(String(id))) ||
  (kind === "reservation" && uuid.test(String(id)));
const orderQuery = (kind, owned = false) => kind === "order"
  ? "SELECT id,usuario_id,total,datos,estado FROM pedidos WHERE id=$1" +
      (owned ? " AND usuario_id=$2" : "") + " FOR UPDATE"
  : "SELECT id,usuario_id,total,estado,payment_id FROM reservas WHERE id=$1" +
      (owned ? " AND usuario_id=$2" : "") + " FOR UPDATE";
const datePlusBusinessDays = (n) => {
  const date = new Date();
  let remaining = n;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (![0,6].includes(date.getUTCDay())) remaining--;
  }
  return date.toISOString().slice(0, 10);
};
async function clipRequest(method, path, body) {
  if (!clipReady()) throw error("Clip no está configurado para esta tienda.", 503);
  let response;
  try {
    response = await fetch(API + path, {
      method, headers: authHeaders(),
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw error("No se pudo contactar a Clip. Intenta nuevamente.", 502);
  }
  if (!response.ok) {
    if ([401, 403].includes(response.status))
      throw error("Clip rechazó la autorización. Comprueba que tus credenciales estén activas y correspondan al dominio de la tienda.", 503);
    throw error("Clip no pudo procesar la solicitud (" + response.status + "). Revisa la configuración de tu cuenta.", 502);
  }
  try { return await response.json(); }
  catch { throw error("Clip devolvió una respuesta inválida.", 502); }
}
async function getVerifiedCheckout(id) {
  const payload = await clipRequest("GET", "/" + encodeURIComponent(id));
  // Nunca confiamos en el webhook ni en los datos devueltos por el navegador:
  // comparamos la respuesta directa de Clip con la solicitud persistida.
  if (payload?.payment_request_id !== id ||
      !Number.isFinite(Number(payload.amount)) ||
      payload.currency !== "MXN")
    throw error("Clip devolvió datos que no corresponden a la solicitud.", 502);
  return payload;
}
const paymentStatus = (value) => value === "CHECKOUT_COMPLETED" ? "approved" :
  value === "CHECKOUT_PENDING" ? "pending" : "pendiente";
async function verifyAttempt(db, attempt, verified) {
  const recordedCents = Number(attempt.amount_cents);
  if (verified.payment_request_id !== attempt.payment_request_id ||
      verified.currency !== "MXN" ||
      cents(Number(verified.amount)) !== recordedCents ||
      (verified.metadata?.external_reference &&
        verified.metadata.external_reference !== attempt.reference))
    throw error("El importe o la referencia verificados por Clip no coinciden.", 409);
  const kind = attempt.kind;
  const target = (await db.query(orderQuery(kind), [attempt.target_id])).rows[0];
  if (!target || cents(Number(target.total)) !== recordedCents)
    throw error("El importe del pedido ya no coincide. Requiere revisión.", 409);

  const status = String(verified.status || "");
  const alreadyCompleted = attempt.status === "CHECKOUT_COMPLETED";
  if (!alreadyCompleted) {
    await db.query(
      "UPDATE clip_payment_requests SET estado=$1,actualizado_en=NOW() WHERE payment_request_id=$2",
      [status, attempt.payment_request_id]
    );
  }
  if (status !== "CHECKOUT_COMPLETED" && !alreadyCompleted)
    return { status: paymentStatus(status), verified: true };
  if (status !== "CHECKOUT_COMPLETED" && alreadyCompleted)
    return { status: "approved", verified: true };

  const receiptNo = String(verified.receipt_no || "").trim();
  if (!receiptNo || receiptNo.length > 180)
    throw error("Clip aún no entregó un comprobante válido para este pago.", 502);
  const paymentId = "clip:" + receiptNo;
  const expectedReference = kind + ":" + target.id;
  const oldReceipt = (await db.query(
    "SELECT reference FROM payment_receipts WHERE payment_id=$1",
    [paymentId]
  )).rows[0];
  if (oldReceipt && oldReceipt.reference !== expectedReference)
    throw error("Un comprobante de Clip está asociado a otra compra.", 409);

  // Registrar pagos repetidos como incidencias, no reemplazar el comprobante
  // válido ni marcar un pedido cancelado como enviado.
  const currentId = kind === "order" ? target.datos?.paymentId : target.payment_id;
  const paid = kind === "order"
    ? target.datos?.paymentStatus === "approved"
    : target.estado === "confirmada";
  const canceled = target.estado === "cancelado";
  if ((paid && currentId !== paymentId) || canceled) {
    await db.query(
      "INSERT INTO commerce_audit(actor,accion,referencia) VALUES(NULL,$1,$2)",
      [canceled ? "clip_pago_en_compra_cancelada" : "clip_pago_duplicado",
       kind + ":" + target.id + ":" + receiptNo]
    );
    await db.query(
      "UPDATE clip_payment_requests SET estado='CHECKOUT_COMPLETED',receipt_no=$1,actualizado_en=NOW() WHERE payment_request_id=$2",
      [receiptNo, attempt.payment_request_id]
    );
    return { status: "requires_review", verified: true };
  }
  await db.query(
    "INSERT INTO payment_receipts(payment_id,reference,estado,datos) VALUES($1,$2,'approved',$3) ON CONFLICT(payment_id) DO NOTHING",
    [paymentId, expectedReference, {
      provider: "clip", paymentRequestId: attempt.payment_request_id,
      receiptNo, amount: Number(verified.amount), currency: "MXN",
      verifiedAt: new Date().toISOString()
    }]
  );
  await db.query(
    "UPDATE clip_payment_requests SET estado='CHECKOUT_COMPLETED',receipt_no=$1,actualizado_en=NOW() WHERE payment_request_id=$2",
    [receiptNo, attempt.payment_request_id]
  );
  if (!paid) {
    if (kind === "order") {
      const data = {
        ...target.datos,
        paymentStatus: "approved", paymentProvider: "clip",
        paymentId, clipPaymentRequestId: attempt.payment_request_id,
        paidAt: new Date().toISOString(),
      };
      if (data.shipping?.length) {
        data.estimatedDelivery = {
          from: datePlusBusinessDays(Math.max(...data.shipping.map(m => m.minDays || 0))),
          to: datePlusBusinessDays(Math.max(...data.shipping.map(m => m.maxDays || 0))),
          basis: "Desde la confirmación del pago; estimación en días hábiles."
        };
      }
      await db.query("UPDATE pedidos SET datos=$1 WHERE id=$2", [data, target.id]);
    } else {
      await db.query(
        "UPDATE reservas SET estado='confirmada',payment_id=$1,pago_confirmado_en=COALESCE(pago_confirmado_en,NOW()) WHERE id=$2",
        [paymentId, target.id]
      );
    }
    await db.query(
      "INSERT INTO customer_notifications(usuario_id,pedido_id,tipo,titulo,mensaje) VALUES($1,$2,'payment_confirmed',$3,$4)",
      [target.usuario_id, kind === "order" ? target.id : null,
       kind === "order" ? "Pago con Clip confirmado" : "Pago de reservación confirmado",
       kind === "order"
         ? "Clip confirmó el pago de tu pedido #" + target.id + ". Consulta el seguimiento en Mis pedidos."
         : "Clip confirmó el pago de tu reservación. Ya puedes obtener los boletos QR en Mis reservaciones."]
    );
  }
  return { status: "approved", verified: true };
}
async function withTransaction(pool, action) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await action(db);
    await db.query("COMMIT");
    return result;
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  } finally { db.release(); }
}
async function syncById(pool, id) {
  if (!uuid.test(id)) throw error("Solicitud inválida.");
  const attempt = (await pool.query(
    "SELECT * FROM clip_payment_requests WHERE payment_request_id=$1",
    [id]
  )).rows[0];
  if (!attempt) return { status: "unknown", verified: false };
  const verified = await getVerifiedCheckout(id);
  return withTransaction(pool, async (db) => {
    const locked = (await db.query(
      "SELECT * FROM clip_payment_requests WHERE payment_request_id=$1 FOR UPDATE",
      [id]
    )).rows[0];
    if (!locked) return { status: "unknown", verified: false };
    return verifyAttempt(db, locked, verified);
  });
}
export function installClipPayments(app, { pool, wrap, signedIn }) {
  app.post("/api/clip/checkout/:kind/:id", signedIn, wrap(async (req, res) => {
    const {kind, id} = req.params;
    if (!acceptableKind(kind,id)) throw error("Referencia de compra inválida.");
    if (!clipReady()) throw error("Clip todavía no está disponible.",503);
    const result = await withTransaction(pool, async (db) => {
      const target = (await db.query(orderQuery(kind,true), [id, req.user.id])).rows[0];
      if (!target) throw error("Compra no encontrada.", 404);
      if (target.estado === "cancelado" ||
          target.datos?.paymentStatus === "approved" ||
          (kind === "reservation" && target.estado === "confirmada") ||
          Number(target.total) < 1)
        throw error("Esta compra no admite un nuevo pago.", 409);
      const last = (await db.query(
        "SELECT * FROM clip_payment_requests WHERE kind=$1 AND target_id=$2 ORDER BY creado_en DESC,payment_request_id DESC LIMIT 1",
        [kind, String(target.id)]
      )).rows[0];
      if (last) {
        const checked = await getVerifiedCheckout(last.payment_request_id);
        const checkedResult = await verifyAttempt(db, last, checked);
        if (checkedResult.status === "approved" || checkedResult.status === "requires_review")
          return { ...checkedResult, url: null };
        const expires = Date.parse(last.expires_at || "");
        if (["CHECKOUT_CREATED","CHECKOUT_PENDING"].includes(checked.status) &&
            Number.isFinite(expires) && expires > Date.now() + 120000 &&
            isCheckoutUrl(last.checkout_url))
          return { url: last.checkout_url, reused: true };
      }
      const reference = randomUUID();
      const base = publicUrl().replace(/\/$/, "");
      const redirect = (result) => base + "/?payment=review&provider=clip&kind=" +
        encodeURIComponent(kind) + "&ref=" + encodeURIComponent(String(target.id)) +
        "&result=" + result;
      const clip = await clipRequest("POST", "", {
        amount: Number(target.total),
        currency: "MXN",
        purchase_description: "Nenufares en el Jardin - " +
          (kind === "order" ? "pedido " : "reservacion ") + target.id,
        redirection_url: {
          success: redirect("success"),
          error: redirect("error"),
          default: redirect("default")
        },
        webhook_url: base + "/api/clip/webhook",
        metadata: { external_reference: reference },
        override_settings: { locale: "es-MX", tip_enabled: false },
        custom_payment_options: { payment_method_types: ["debit","credit"] }
      });
      if (!uuid.test(String(clip?.payment_request_id || "")) ||
          !isCheckoutUrl(clip.payment_request_url) ||
          clip.status !== "CHECKOUT_CREATED")
        throw error("Clip devolvió un enlace de pago inválido.", 502);
      await db.query(
        "INSERT INTO clip_payment_requests(payment_request_id,kind,target_id,usuario_id,referencia,monto_centavos,estado,checkout_url,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [clip.payment_request_id, kind, String(target.id), req.user.id,
         reference, cents(Number(target.total)), clip.status, clip.payment_request_url,
         clip.expires_at || new Date(Date.now() + 72 * 3600000).toISOString()]
      );
      return { url: clip.payment_request_url, paymentRequestId: clip.payment_request_id };
    });
    if (result.status === "approved" || result.status === "requires_review")
      return res.status(409).json({ message: result.status === "approved"
        ? "Clip ya confirmó el pago. Consulta tu cuenta."
        : "Se detectó un pago que requiere revisión del vivero." });
    res.json(result);
  }));

  app.post("/api/clip/verify/:kind/:id", signedIn, wrap(async (req,res) => {
    const {kind,id} = req.params;
    if (!acceptableKind(kind,id)) throw error("Compra inválida.");
    const owner = (await pool.query(
      kind === "order"
        ? "SELECT id FROM pedidos WHERE id=$1 AND usuario_id=$2"
        : "SELECT id FROM reservas WHERE id=$1 AND usuario_id=$2",
      [id,req.user.id]
    )).rows[0];
    if (!owner) throw error("Compra no encontrada.",404);
    const last = (await pool.query(
      "SELECT payment_request_id FROM clip_payment_requests WHERE kind=$1 AND target_id=$2 ORDER BY creado_en DESC,payment_request_id DESC LIMIT 1",
      [kind,String(owner.id)]
    )).rows[0];
    if (!last) throw error("No hay pago de Clip para esta compra.",404);
    res.json(await syncById(pool,last.payment_request_id));
  }));

  // Clip no publica una firma verificable en este webhook. Por eso ignoramos
  // sus estados y siempre consultamos a Clip con las claves privadas.
  app.post("/api/clip/webhook", wrap(async (req,res) => {
    const id = String(
      req.body?.origin === "checkout-api" ? req.body.id :
        req.body?.resource === "CHECKOUT" ? req.body.payment_request_id : ""
    );
    if (!uuid.test(id)) return res.json({ received: true });
    const result = await syncById(pool,id);
    // Sin datos guardados no se puede afectar una orden.
    res.json({ received: true, verified: result.verified });
  }));
}
