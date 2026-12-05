// Prepara un imagotipo claro para la barra de navegación: sin subir
// el archivo original a Render ni perder la transparencia.
export async function prepareBrandLogo(file) {
  if (!file || !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 8 * 1024 * 1024) {
    throw new Error("Selecciona PNG, JPG o WebP de hasta 8 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height) throw new Error("La imagen no tiene dimensiones válidas.");
    for (const maxSide of [840, 640, 480, 320]) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No se pudo procesar la imagen.");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.92, 0.8, 0.68, 0.53]) {
        const url = canvas.toDataURL("image/webp", quality);
        if (url.startsWith("data:image/webp;base64,") && url.length < 290000) return url;
      }
      const png = canvas.toDataURL("image/png");
      if (png.startsWith("data:image/png;base64,") && png.length < 290000) return png;
    }
    throw new Error("El archivo es demasiado pesado; usa una imagen de menor tamaño.");
  } finally {
    bitmap.close();
  }
}
