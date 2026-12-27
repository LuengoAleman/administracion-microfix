// De qué taller es la página. Sin nombre en el enlace, es la web de Microfix
const p = new URLSearchParams(globalThis.window?.location.search || ""), pedido = (p.get("taller") || "").toLowerCase()
let guardado = ""
try { if (/^[a-z0-9][a-z0-9-]{2,39}$/.test(pedido)) sessionStorage.setItem("taller", pedido); guardado = sessionStorage.getItem("taller") || "" } catch { guardado = pedido }
export const TALLER = p.has("panel") ? "" : guardado
let sufijo = ""
export const usarTaller = slug => { sufijo = slug ? `&taller=${slug}` : "" }
export const enlace = q => `${window.location.origin}/?${q}${sufijo}`
