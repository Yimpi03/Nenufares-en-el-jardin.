// Una guía editorial para los textos realmente visibles en la tienda.
// Las claves permanecen estables para respetar los cambios existentes en PostgreSQL.
const groups = (...entries) => entries.map(([title, indexes]) => ({ title, indexes }));
const labelByIndex = (labels) => Object.fromEntries(labels.map((label, index) => [String(index), label]));
export const editorModules = {
  "Inicio": {
    description: "Portada principal, frases de bienvenida, botones y franja de categorías.",
    placement: "Primera pantalla, antes del catálogo",
    preview: { eyebrow: ["0"], title: ["1", "2", "3"], body: ["4"], actions: ["5", "6"], details: ["7", "8"] },
    groups: groups(
      ["Presentación principal", [0, 1, 2, 3, 4]],
      ["Botones de la portada", [5, 6]],
      ["Fotografía y mensajes decorativos", [7, 8, 9, 10, 11, 12, 13, 14, 15]],
      ["Franja debajo de la portada", [16, 17, 18, 19]]
    ),
    labels: labelByIndex([
      "Frase pequeña encima del título", "Título principal · primera línea",
      "Título principal · segunda línea", "Título principal · palabra destacada",
      "Descripción debajo del título", "Botón para ir al catálogo", "Botón para ver eventos",
      "Frase pequeña inferior · línea 1", "Frase pequeña inferior · línea 2",
      "Texto sobre la fotografía", "Identificador junto a la foto",
      "Nota flotante · primera línea", "Nota flotante · texto destacado",
      "Texto de la tarjeta de peces koi", "Enlace para explorar peces", "Indicador para desplazarse",
      "Franja inferior · nenúfares", "Franja inferior · peces koi",
      "Franja inferior · semillas", "Franja inferior · encuentros"
    ]),
  },
  "Menú": {
    description: "Enlaces de navegación y botones de la parte superior de la tienda.",
    placement: "Barra superior del sitio",
    preview: { title: ["2", "3", "4", "5"], actions: ["6", "7"] },
    groups: groups(["Navegación principal", [2, 3, 4, 5]], ["Accesos de cliente", [6, 7]]),
    labels: labelByIndex(["Marca antigua (no editable aquí)", "Submarca antigua (no editable aquí)",
      "Enlace de productos", "Enlace de eventos", "Enlace de promociones", "Enlace de ubicación",
      "Botón de inicio de sesión", "Botón del carrito"]),
    hidden: ["0", "1"],
    note: "El imagotipo actual se gestiona como recurso gráfico y no cambia mediante textos. No se muestran los campos antiguos que ya no se usan.",
  },
  "Catálogo": {
    description: "Encabezado, búsqueda, categorías y ficha de los artículos del catálogo.",
    placement: "Sección Productos",
    preview: { eyebrow: ["0"], title: ["1", "2"], body: ["3", "4"], actions: ["5", "10"], details: ["14", "15", "16", "17", "18"] },
    groups: groups(
      ["Cabecera y búsqueda", [0, 1, 2, 3, 4]],
      ["Tarjetas y ficha del producto", [5, 6, 7, 8, 9, 10, 11, 12, 13]],
      ["Filtros de categorías", [14, 15, 16, 17, 18]]
    ),
    labels: labelByIndex([
      "Etiqueta pequeña del catálogo", "Título · primera parte", "Título · palabra destacada",
      "Texto del buscador", "Aviso cuando no hay resultados", "Botón para ver un producto",
      "Encabezado de selección de tamaño", "Etiqueta de métodos de entrega",
      "Etiqueta de cantidad", "Nota sobre costo de envío", "Botón para añadir al carrito",
      "Enlace a condiciones de compra", "Palabra de disponibilidad",
      "Aviso sobre dimensiones y medidas",
      "Filtro · Todos los productos", "Filtro · Nenúfares", "Filtro · Lotos",
      "Filtro · Peces", "Filtro · Semillas"
    ]),
    manage: { tab: "inventario", subtab: "productos", label: "Editar fotos, nombres, precios y descripciones de productos" },
    note: "Los nombres, fotografías, precios y descripciones de cada producto se modifican en Inventario del Vivero → Productos.",
  },
  "Eventos": {
    description: "Encabezado de la agenda, descripción general y botón de reservación.",
    placement: "Sección Eventos y talleres",
    preview: { eyebrow: ["0"], title: ["1", "2"], body: ["3", "5"], actions: ["4"] },
    groups: groups(["Presentación de la agenda", [0, 1, 2, 3]], ["Botones y avisos", [4, 5]]),
    labels: labelByIndex(["Etiqueta pequeña de la agenda", "Título · Eventos",
      "Título · Talleres", "Descripción de la sección", "Botón para reservar",
      "Mensaje cuando no hay eventos"]),
    manage: { tab: "eventos", label: "Editar cada evento: fecha, hora, imágenes y detalles" },
    note: "Cada evento y taller tiene información propia. Su nombre, horario, imagen y cupo se administran en Publicar Eventos.",
  },
  "Paquetes y promociones": {
    description: "Presentación de promociones y mensajes generales en las tarjetas de paquetes.",
    placement: "Sección Promociones",
    preview: { eyebrow: ["0"], title: ["1", "2"], body: ["3"], actions: ["8"], details: ["4", "5", "6", "7"] },
    groups: groups(["Encabezado de promociones", [0, 1, 2, 3]], ["Mensajes de las tarjetas", [4, 5, 6, 7, 8]]),
    labels: labelByIndex(["Etiqueta superior de promociones", "Título · primera parte",
      "Título · palabra destacada", "Descripción de la sección", "Sufijo del descuento",
      "Identificador de precio del paquete", "Texto de existencias", "Mensaje sin stock",
      "Botón para añadir el paquete"]),
    manage: { tab: "inventario", subtab: "paquetes", label: "Editar paquetes: foto, nombre, contenido y precio" },
    note: "Para cambiar el nombre, descripción, imagen, precio o contenido de un paquete, entra a Inventario del Vivero → Paquetes y promociones.",
  },
  "Ubicación": {
    description: "Encabezado, indicaciones de visita, acceso a Maps y avisos sobre envíos.",
    placement: "Sección Ubicación y mapa",
    preview: { eyebrow: ["0"], title: ["1", "2"], body: ["3", "11", "12"], actions: ["6", "13"], details: ["10"] },
    groups: groups(["Encabezado y local", [0, 1, 2, 3, 4, 5]],
      ["Google Maps y mensajes de ubicación", [6, 7, 8, 9]],
      ["Avisos informativos sobre envíos", [10, 11, 12, 13]]),
    labels: labelByIndex(["Etiqueta superior", "Título · primera parte",
      "Título · palabra destacada", "Etiqueta del punto de recolección",
      "Mensaje alternativo si NO hay dirección registrada", "Etiqueta de contacto",
      "Texto del botón de Google Maps", "Título alternativo cuando no hay mapa",
      "Descripción alternativa del mapa", "Botón alternativo de Maps",
      "Encabezado del aviso de envío", "Descripción de métodos de envío",
      "Nota antes de comprar", "Enlace de políticas de envío"]),
    conditional: { "4": "Solo aparece cuando no existe una dirección comercial guardada.",
      "7": "Solo aparece cuando no hay mapa disponible.", "8": "Solo aparece cuando no hay mapa disponible.", "9": "Solo aparece cuando no hay mapa disponible." },
    manage: { tab: "inventario", subtab: "politicas", label: "Editar domicilio, teléfono y datos del negocio" },
    note: "La dirección que aparece en la tienda y en el mapa se cambia en Inventario del Vivero → Políticas y contacto. El enlace oficial de Google Maps no se edita aquí.",
  },
  "Proveedores": {
    description: "Presentación y mensajes de la sección pública de distribuidores.",
    placement: "Debajo del mapa, sección Distribuidores",
    preview: { eyebrow: ["0"], title: ["1"], body: ["2", "4"], details: ["3"] },
    groups: groups(["Encabezado y carrusel", [0, 1, 2]],
      ["Mensajes alternativos", [3, 4]]),
    labels: labelByIndex(["Etiqueta pequeña de colaboradores", "Título de distribuidores",
      "Texto de desplazamiento del carrusel", "Etiqueta alternativa del distribuidor",
      "Aviso cuando no hay distribuidores"]),
    manage: { tab: "proveedores", label: "Editar nombre, imagen y datos de cada distribuidor" },
    note: "Los nombres y logotipos de los distribuidores se cambian en Gestión de Proveedores. Este apartado solo controla los encabezados y avisos del carrusel.",
  },
  "Pie de página": {
    description: "Descripción del vivero, títulos, enlaces y textos al final de la tienda.",
    placement: "Parte inferior de todas las secciones",
    preview: { title: ["0", "1"], body: ["2"], details: ["3", "9", "11"], actions: ["4", "5", "8"] },
    groups: groups(["Marca y presentación", [0, 1, 2]],
      ["Enlaces del pie de página", [3, 4, 5, 6, 7, 8]],
      ["Contacto y avisos legales", [9, 10, 11, 12, 13, 14, 15]]),
    labels: labelByIndex(["Nombre del vivero · parte 1", "Nombre del vivero · parte 2",
      "Descripción corta del vivero", "Título de los enlaces", "Enlace Productos",
      "Enlace Eventos", "Enlace Promociones", "Enlace Reservar",
      "Enlace Ubicación", "Título de la columna de contacto",
      "Dirección alternativa sin domicilio guardado", "Derechos reservados",
      "Enlace Créditos de imágenes", "Sello inferior 1", "Sello inferior 2", "Sello inferior 3"]),
    conditional: { "10": "Solo aparece cuando no existe un domicilio comercial guardado." },
    manage: { tab: "inventario", subtab: "politicas", label: "Actualizar dirección y datos comerciales del pie de página" },
  },
  "Aviso de envío": {
    description: "Franja de información sobre envíos visible al inicio del sitio.",
    placement: "Debajo del menú principal",
    preview: { eyebrow: ["0"], body: ["1"] },
    groups: groups(["Franja informativa de envío", [0, 1]]),
    labels: labelByIndex(["Etiqueta pequeña del aviso", "Texto destacado de métodos de envío"]),
    note: "Este texto es informativo. Las tarifas y los métodos reales se cambian en Costos de envío.",
    manage: { tab: "inventario", subtab: "envios", label: "Administrar métodos y tarifas de envío" },
  },
  "Carrito": {
    description: "Títulos, avisos y botones del carrito de compras del cliente.",
    placement: "Panel lateral al pulsar Carrito",
    preview: { title: ["0"], body: ["1", "4"], details: ["2", "3", "5"], actions: ["6", "12"] },
    groups: groups(["Carrito y resumen", [0, 1, 2, 3, 4, 5, 6]],
      ["Ventana de detalle del producto", [7, 8, 9, 10, 11, 12]]),
    labels: labelByIndex(["Título del carrito", "Aviso de carrito vacío",
      "Etiqueta de subtotal", "Etiqueta de envío", "Aviso de envío por calcular",
      "Etiqueta del subtotal de productos", "Botón para proceder al pago",
      "Etiqueta de tamaño", "Etiqueta de entrega", "Instrucción de selección",
      "Etiqueta de cantidad", "Subtotal sin envío", "Botón guardar cambios"]),
    note: "Estos son textos visibles. El cálculo de precios, pagos y envíos no se puede modificar desde este editor para evitar errores.",
  },
};

export const editableModules = Object.keys(editorModules);
export function editorFields(module) {
  const config = editorModules[module];
  if (!config) return [];
  return config.groups.flatMap(group =>
    group.indexes.filter(index => !config.hidden?.includes(String(index))).map(index => ({
      key: String(index),
      group: group.title,
      label: config.labels[String(index)] || "Texto " + index,
      tip: config.conditional?.[String(index)] || "",
    }))
  );
}
