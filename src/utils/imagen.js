// Achica la foto (máx. 1280 px) para que suba rápido y no ocupe lugar. También le saca la ubicación.
export async function achicar(origen, max = 1280) {
  const img = origen instanceof HTMLVideoElement ? origen : await createImageBitmap(origen, { imageOrientation: "from-image" })
  const w = img.videoWidth || img.width, h = img.videoHeight || img.height
  const k = Math.min(1, max / Math.max(w, h))
  const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k)
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, mal) => c.toBlob(b => b ? ok(b) : mal(new Error("No se pudo leer la foto")), "image/jpeg", .82))
}
export const aBase64 = blob => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = mal; r.readAsDataURL(blob) })
