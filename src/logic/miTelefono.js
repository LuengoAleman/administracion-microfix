import { buscarModelos } from "./modelos.js"
// Dónde se lee el modelo en cada marca. Los nombres cambian un poco según la versión.
const PASOS = {
  Apple: ["Abrí Ajustes", "Tocá General", "Tocá Información", "Mirá «Nombre del modelo»"],
  Samsung: ["Abrí Ajustes", "Bajá hasta el final: Acerca del teléfono", "Mirá el nombre y el «Número de modelo» (empieza con SM-)"],
  Motorola: ["Abrí Configuración", "Bajá hasta Acerca del teléfono", "Mirá «Modelo» o «Dispositivo»"],
  Xiaomi: ["Abrí Ajustes", "Tocá Sobre el teléfono (es lo primero o lo último de la lista)", "Mirá «Nombre del dispositivo» o «Modelo»"],
  Huawei: ["Abrí Ajustes", "Tocá Acerca del teléfono", "Mirá «Modelo»"],
}
const OTRA = ["Abrí Ajustes o Configuración", "Bajá hasta Acerca del teléfono (a veces está dentro de «Sistema»)", "Mirá «Modelo» o «Número de modelo»"]
export const MARCAS_GUIA = ["Samsung", "Motorola", "Apple", "Xiaomi", "Otra"]
export const comoVerModelo = marca => PASOS[/iphone/i.test(marca) ? "Apple" : marca] || OTRA
// Cuando el teléfono no se puede usar, el menú no sirve
export const SIN_MENU = ["Mirá la caja o la factura de compra", "Buscá la letra chica en la parte de atrás, sin la funda", "Si tenés el chip en una bandeja, a veces está grabado ahí o al lado", "Si no aparece, mandanos la foto del dorso y lo identificamos nosotros"]

// Lo que el navegador cuenta del teléfono. El iPhone no dice cuál es, y una computadora no sirve.
export async function leerTelefono(nav = navigator) {
  if (/iPhone/.test(nav.userAgent)) return { marca: "Apple", codigo: "" }
  if (!/Android/.test(nav.userAgent)) return { marca: "", codigo: "" }
  let codigo = ""
  try { codigo = (await nav.userAgentData?.getHighEntropyValues(["model"]))?.model || "" } catch { /* no lo informa */ }
  if (!codigo) codigo = /Android [\d.]+; ([^;)]+?)(?: Build|[;)])/.exec(nav.userAgent)?.[1] || ""
  if (codigo === "K" || /^(mobile|tablet|[a-z]{2}(-[a-z]{2})?)$/i.test(codigo)) codigo = ""
  return { marca: /^SM-/i.test(codigo) ? "Samsung" : /^(moto|XT\d)/i.test(codigo) ? "Motorola" : "", codigo }
}
export function modelosPorCodigo(lista, codigo) {
  if (!codigo) return []
  // "SM-A546B" puede figurar como "SM-A546E": cambia la última letra según el país
  for (const c of [codigo, /^SM-[A-Z]\d{3}/i.exec(codigo)?.[0]]) { const r = c ? buscarModelos(lista, c, 4) : []; if (r.length) return r }
  return []
}
