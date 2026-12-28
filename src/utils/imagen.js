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
// Logo liviano: entra en la orden, el PDF y la página sin demorar. Conserva el fondo transparente
export async function achicarLogo(archivo, tope = 240000) {
  const url = URL.createObjectURL(archivo), img = new Image()
  try {
    img.src = url; await img.decode()
    const W = img.naturalWidth || 600, H = img.naturalHeight || 300
    for (const max of [700, 500, 360, 240]) {
      const k = Math.min(1, max / Math.max(W, H)), c = document.createElement("canvas")
      c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height)
      const d = c.toDataURL("image/png"); if (d.length <= tope) return d
    }
    throw new Error("grande")
  } finally { URL.revokeObjectURL(url) }
}
