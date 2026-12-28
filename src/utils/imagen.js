import { colorMarca } from "../logic/marcas.js"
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
// Foto lista para el PDF, con los daños dibujados y numerados. Si no se puede leer devuelve null y el PDF sale igual
export async function fotoParaPdf({ url, cara, marcas }, max = 900) {
  try {
    const r = await fetch(url); if (!r.ok) return null
    const img = await createImageBitmap(await r.blob(), { imageOrientation: "from-image" }), k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas")
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    const x = c.getContext("2d"), g = Math.max(c.width, c.height) / 180; x.drawImage(img, 0, 0, c.width, c.height)
    ;(marcas || []).forEach((m, i) => {
      const w = m.w * c.width, h = m.h * c.height, cx = m.x * c.width + w / 2, cy = m.y * c.height + h / 2
      for (const [ancho, color] of [[g * 1.9, "#000"], [g, colorMarca(m.tipo)]]) { x.beginPath(); x.ellipse(cx, cy, w / 2, h / 2, 0, 0, 7); x.lineWidth = ancho; x.strokeStyle = color; x.stroke() }
      const px = Math.max(g * 4, m.x * c.width), py = Math.max(g * 4, m.y * c.height)
      x.beginPath(); x.arc(px, py, g * 4.6, 0, 7); x.fillStyle = "#000"; x.fill(); x.beginPath(); x.arc(px, py, g * 4, 0, 7); x.fillStyle = colorMarca(m.tipo); x.fill()
      x.fillStyle = "#000"; x.font = `bold ${g * 5.6}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(i + 1, px, py + g * .2)
    })
    return { cara, marcas: marcas || [], datos: c.toDataURL("image/jpeg", .8), w: c.width, h: c.height }
  } catch { return null }
}
