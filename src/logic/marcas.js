// Daños que se marcan sobre la foto de ingreso. Las medidas van de 0 a 1 para que sirvan en cualquier pantalla.
export const TIPOS_MARCA = { Roto: "#ff4d6d", Rajado: "#ff8a4d", Rayado: "#ffd23f", Golpe: "#ff7ae0", Mojado: "#22d3ee", "Falta pieza": "#a58bff", Mancha: "#35d07f", Otro: "#ffffff" }
const acotar = (n, min, max) => Math.min(max, Math.max(min, n))
// Una marca puede tener varios daños: "Roto + Rayado". El color es el del primero
export const colorMarca = tipo => TIPOS_MARCA[String(tipo).split(" + ")[0]] || "#ffffff"
// Lo que se ve al recibirlo, aunque no haya fotos
export const GRUPOS_DANO = [
  { nombre: "Pantalla", color: "#4d8dff", lista: ["Pantalla rota", "Pantalla rajada", "Pantalla rayada", "Pantalla con manchas", "Pantalla con líneas", "No da imagen", "No responde al tacto"] },
  { nombre: "Tapa, marco y cámara", color: "#ff9540", lista: ["Tapa rajada", "Tapa rayada", "Vidrio de cámara roto", "Vidrio de cámara rayado", "Marco rayado", "Marco golpeado", "Falta parte del marco", "Doblado"] },
  { nombre: "Funcionamiento", color: "#e5484d", lista: ["No enciende", "Se reinicia solo", "Se apaga solo", "Queda en el logo", "No carga", "Batería gastada", "Sin señal", "Sin Wi-Fi ni Bluetooth", "Falla el audio", "Falla la cámara"] },
  { nombre: "Qué le pasó", color: "#22b8cf", lista: ["Mojado", "Se cayó", "Faltan piezas", "Ya fue abierto"] },
]
export const DANOS = GRUPOS_DANO.flatMap(g => g.lista)
export const colorDano = x => GRUPOS_DANO.find(g => g.lista.includes(x))?.color || "#8b8b95"
const A_LA_VISTA = new Set([...GRUPOS_DANO[0].lista.filter(x => !["No da imagen", "No responde al tacto"].includes(x)), ...GRUPOS_DANO[1].lista, "Mojado", "Faltan piezas"])
export const SIN_DANOS = "Sin daños a la vista"
export function leerEstado(texto) {
  const partes = String(texto || "").split(", ").filter(Boolean), conocidas = [...DANOS, SIN_DANOS], otro = partes.filter(p => !conocidas.includes(p)).join(", ")
  return { sel: partes.filter(p => conocidas.includes(p)), otro: otro || null }
}
// Un equipo sano por fuera puede no cargar: "sin daños a la vista" solo choca con lo que se ve
export function alternarDano(sel, x) {
  if (sel.includes(x)) return sel.filter(y => y !== x)
  return [...sel.filter(y => x === SIN_DANOS ? !A_LA_VISTA.has(y) : !(A_LA_VISTA.has(x) && y === SIN_DANOS)), x]
}
export const conDetalle = (texto, x) => { const e = leerEstado(texto); return !x || e.sel.includes(x) ? texto || "" : textoEstado({ ...e, sel: alternarDano(e.sel, x) }) }
export const sinDetalles = (texto, xs) => { const e = leerEstado(texto); return textoEstado({ ...e, sel: e.sel.filter(y => !xs.includes(y)) }) }
export const textoEstado = ({ sel, otro }) => [...sel, otro?.trim()].filter(Boolean).join(", ")
// Tocar deja un círculo; arrastrar marca toda la zona
export function armarMarca(a, b, tipo, nota = "") {
  const w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y), toque = w < .03 && h < .03
  const W = toque ? .12 : Math.max(w, .05), H = toque ? .12 : Math.max(h, .05)
  const x = acotar(toque ? a.x - W / 2 : Math.min(a.x, b.x), 0, 1 - W), y = acotar(toque ? a.y - H / 2 : Math.min(a.y, b.y), 0, 1 - H)
  return Object.fromEntries(Object.entries({ x, y, w: W, h: H }).map(([k, v]) => [k, Math.round(v * 1000) / 1000]).concat([["tipo", tipo], ["nota", nota]]))
}
export const textoMarca = m => { const t = m.tipo.split(" + "), nota = m.nota?.trim(), con = nota ? t.filter(x => x !== "Otro") : t; return con.length && nota ? `${con.join(" + ")}: ${nota}` : nota || con.join(" + ") }
export const CARA = { frente: "Frente", dorso: "Dorso" }
// Texto para la orden impresa y el PDF
export const resumenMarcas = fotos => ["frente", "dorso"].map(c => {
  const l = fotos.filter(f => f.cara === c && (!f.momento || f.momento === "ingreso")).flatMap(f => f.marcas || [])
  return l.length ? `${CARA[c]}: ${l.map(textoMarca).join(", ")}` : ""
}).filter(Boolean).join(". ")
