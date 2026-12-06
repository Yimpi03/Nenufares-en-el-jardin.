ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS consentimiento JSONB;
CREATE TABLE IF NOT EXISTS store_settings (id INTEGER PRIMARY KEY CHECK(id=1), datos JSONB NOT NULL);
INSERT INTO store_settings VALUES(1,'{"sellerName":"Nenúfares en el Jardín","sellerLegalName":"","sellerAddress":"","contactEmail":"admisariteyaflores@gmail.com","contactPhone":"","shippingNotes":"Coordina la entrega con el vendedor antes del despacho.","returnNotes":"","privacyNotes":""}') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS shipping_methods(id TEXT PRIMARY KEY,label TEXT NOT NULL,families JSONB NOT NULL,cost NUMERIC(12,2) NOT NULL CHECK(cost>=0),min_days INTEGER NOT NULL CHECK(min_days>=0),max_days INTEGER NOT NULL CHECK(max_days>=min_days),quote_required BOOLEAN NOT NULL DEFAULT TRUE,enabled BOOLEAN NOT NULL DEFAULT TRUE,carrier TEXT NOT NULL DEFAULT '',notes TEXT NOT NULL DEFAULT '');
INSERT INTO shipping_methods VALUES
 ('pickup','Recoger en sucursal','["fish","waterlily","lotus","seeds","other"]',0,1,3,false,true,'Sucursal del vendedor','Confirmar domicilio y horario con el vendedor.'),
 ('local','Envío local','["fish","waterlily","lotus","seeds","other"]',0,1,3,true,true,'Acordar con el vendedor','Solo dentro de la ciudad; requiere cotización.'),
 ('air','Envío aéreo de peces','["fish"]',0,1,3,true,true,'Por confirmar','Requiere confirmación de ruta, transportista y embalaje de organismos vivos.'),
 ('national','Envío nacional','["waterlily","lotus","seeds"]',0,3,8,true,true,'Por confirmar','Tarifa y cobertura por confirmar; no admite peces.'),
 ('correos_nacional','Correos de México · nacional','["seeds"]',0,5,15,true,true,'Correos de México','Solo semillas; cobertura y tarifa por confirmar.'),
 ('correos_sucursal','Correos de México · retiro en sucursal postal','["seeds"]',0,5,15,true,true,'Correos de México','Solo semillas; indicar sucursal postal y confirmar disponibilidad.') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS paquetes(id TEXT PRIMARY KEY,datos JSONB NOT NULL,stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),activo BOOLEAN NOT NULL DEFAULT TRUE);
INSERT INTO paquetes VALUES
 ('promo-1','{"title":"Estanque Completo","subtitle":"Paquete Fundador","description":"3 nenúfares + 2 lotos + 4 peces koi + asesoría de 1 hora. Contenido sujeto a confirmación del vendedor.","basePrice":320,"promotionPrice":229,"families":["fish","waterlily","lotus"],"theme":"card-green"}',0,true),
 ('promo-2','{"title":"Jardín Zen","subtitle":"Edición Verano","description":"5 lotos sagrados + sustrato y macetas. Confirma contenido con el vendedor.","basePrice":210,"promotionPrice":159,"families":["lotus"],"theme":"card-teal"}',0,true),
 ('promo-3','{"title":"Colección Koi","subtitle":"3 ejemplares","description":"Selección de tres peces koi; confirma variedades y condiciones con el vendedor.","basePrice":280,"promotionPrice":220,"families":["fish"],"theme":"card-dark"}',0,true) ON CONFLICT DO NOTHING;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS checkout_key UUID;
CREATE UNIQUE INDEX IF NOT EXISTS pedidos_checkout_key ON pedidos(usuario_id,checkout_key) WHERE checkout_key IS NOT NULL;
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'pendiente';
CREATE TABLE IF NOT EXISTS entradas(token_hash TEXT PRIMARY KEY,reserva_id UUID NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,ordinal INTEGER NOT NULL,usado_en TIMESTAMPTZ,usado_por BIGINT REFERENCES usuarios(id),UNIQUE(reserva_id,ordinal));
CREATE TABLE IF NOT EXISTS payment_receipts(payment_id TEXT PRIMARY KEY,reference TEXT NOT NULL,estado TEXT NOT NULL,datos JSONB NOT NULL,actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE IF NOT EXISTS login_failures (key TEXT PRIMARY KEY,attempts INTEGER NOT NULL,until_at TIMESTAMPTZ NOT NULL);
CREATE TABLE IF NOT EXISTS commerce_audit(id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor BIGINT REFERENCES usuarios(id),accion TEXT NOT NULL,referencia TEXT NOT NULL,creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW());

ALTER TABLE reservas ADD COLUMN IF NOT EXISTS payment_id TEXT;


-- El cliente puede ocultar pedidos y reservaciones de su historial.
-- Nunca se eliminan recibos, QR, escaneos, pedidos o registros administrativos.
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS oculto_cliente BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS oculto_cliente BOOLEAN NOT NULL DEFAULT FALSE;

-- Imagen del distribuidor almacenada de forma persistente en PostgreSQL, no en disco efímero de Render.
ALTER TABLE proveedores ADD COLUMN IF NOT EXISTS imagen_logo TEXT;


-- Conserva la primera confirmación de pago del boleto, diferente de la fecha
-- de creación de la reservación. Idempotente en cada reinicio de Render.
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS pago_confirmado_en TIMESTAMPTZ;
-- Para registros anteriores al cambio, la API puede mostrar la fecha de
-- actualización del comprobante como referencia, pero no la confunde
-- con la primera confirmación real y no la almacena como si fuera exacta.

-- Notificaciones persistentes y privadas para cada cliente.
CREATE TABLE IF NOT EXISTS customer_notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  pedido_id BIGINT REFERENCES pedidos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  leido_en TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS customer_notifications_user_latest
ON customer_notifications(usuario_id, creado_en DESC, id DESC);

-- El aéreo no podrá ofrecerse mientras el vivero no lo configure.
-- No afecta la información de pedidos anteriores.
UPDATE shipping_methods SET enabled=FALSE WHERE id='air';


-- Tarifas administrables: cada transportista nacional cobra por cajas físicas,
-- con capacidad editable. Nunca asignamos una tarifa nacional inventada.
ALTER TABLE shipping_methods ADD COLUMN IF NOT EXISTS items_per_box INTEGER NOT NULL DEFAULT 2 CHECK (items_per_box BETWEEN 1 AND 1000);
-- El vivero confirmó recolección únicamente para peces.
UPDATE shipping_methods SET families='["fish"]'::jsonb,
  enabled=TRUE,cost=0,quote_required=FALSE,label='Recoger en sucursal',
  carrier='Sucursal del vivero',
  notes='Gratis y exclusivo para peces. Fecha y hora asignadas por el administrador después de confirmar el pago.'
WHERE id='pickup';
-- Local: un viaje consolidado por 350 MXN hasta que el administrador modifique
-- la tarifa. Respetamos cualquier tarifa previamente configurada.
UPDATE shipping_methods SET cost=350,quote_required=FALSE,notes='Una tarifa por viaje a una dirección, siempre que todo quepa en el vehículo.'
WHERE id='local' AND cost=0 AND quote_required=TRUE;
-- Sin precio nacional configurado no debe anunciarse un cálculo falso ni
-- obligarse al cliente a solicitar una cotización manual.
UPDATE shipping_methods SET enabled=FALSE
WHERE id IN ('national','correos_nacional') AND cost=0 AND quote_required=TRUE;
-- Un solo servicio postal nacional, sin duplicarlo como retiro en Correos.
UPDATE shipping_methods SET enabled=FALSE WHERE id='correos_sucursal';
UPDATE shipping_methods SET carrier='DHL',label='DHL · envío nacional'
WHERE id='national' AND carrier IN ('Por confirmar','');

-- Clip: guardar cada solicitud antes de aceptar notificaciones o mostrar pagos
-- como aprobados. Permite reintentos y mantiene el registro de auditoría.
CREATE TABLE IF NOT EXISTS clip_payment_requests (
  payment_request_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('order','reservation')),
  target_id TEXT NOT NULL,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id),
  reference TEXT NOT NULL UNIQUE,
  amount_cents BIGINT NOT NULL CHECK(amount_cents >= 100),
  status TEXT NOT NULL,
  checkout_url TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  receipt_no TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS clip_requests_target_latest
  ON clip_payment_requests(kind,target_id,creado_en DESC);
CREATE UNIQUE INDEX IF NOT EXISTS clip_requests_receipt_unique
  ON clip_payment_requests(receipt_no) WHERE receipt_no IS NOT NULL;
