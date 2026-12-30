import { puede } from "./acceso.js"
import { VECES } from "./guia.js"
import { conDetalle, leerEstado, sinDetalles } from "./marcas.js"

// Orden sin reparación elegida: primero la mira un técnico
export const A_DIAGNOSTICAR = "A diagnosticar"
// Una orden puede llevar varias reparaciones: "Cambio de pantalla + Cambio de tapa". La primera manda en área y repuesto
export const reparacionesDe = tipo => !tipo || tipo === A_DIAGNOSTICAR ? [] : String(tipo).split(" + ")
export const unirReparaciones = lista => [...new Set(lista)].join(" + ")

// Qué se le propone reparar por cada detalle. Proponer no es elegir: el cliente puede no querer arreglarlo
export const SUGIERE = {
  "Pantalla rota": ["Cambio de pantalla"], "Pantalla rajada": ["Cambio de vidrio", "Cambio de pantalla"], "Pantalla rayada": ["Cambio de vidrio"],
  "Pantalla con manchas": ["Cambio de pantalla"], "No da imagen": ["Cambio de pantalla"], "Pantalla con líneas": ["Cambio de pantalla"], "No responde al tacto": ["Cambio de pantalla"],
  "Tapa rajada": ["Cambio de tapa"], "Tapa rayada": ["Cambio de tapa"], "Vidrio de cámara roto": ["Vidrio de cámara"], "Vidrio de cámara rayado": ["Vidrio de cámara"],
  "Marco rayado": ["Arreglo de marco"], "Marco golpeado": ["Arreglo de marco"], "Falta parte del marco": ["Arreglo de marco"], "Doblado": ["Arreglo de marco"],
  "No enciende": ["Placa / Componentes", "Batería"], "Queda en el logo": ["Software", "Placa / Componentes"], "No carga": ["Conector de carga", "Batería"], "Batería gastada": ["Batería"],
  "Se reinicia solo": ["Placa / Componentes", "Batería"], "Se apaga solo": ["Batería", "Placa / Componentes"],
  "Sin señal": ["Señal"], "Sin Wi-Fi ni Bluetooth": ["Wi-Fi / Bluetooth"], "Falla el audio": ["Auricular/Micrófono"], "Falla la cámara": ["Cámara"], "Mojado": ["Limpieza química"],
}
// Cada detalle marcado, con lo que se propone. Lo escrito a mano va sin propuesta
export function detallesDe(estado) {
  const { sel, otro } = leerEstado(estado)
  return [...sel, ...(otro ? [otro] : [])].map(nombre => ({ nombre, propone: SUGIERE[nombre] || [] }))
}
// Lo que se vio pero el cliente no pidió arreglar. Solo cuando eligió alguna reparación
export function sinReparar(estado, tipo) {
  const l = reparacionesDe(tipo)
  return l.length ? detallesDe(estado).filter(d => d.propone.length && !d.propone.some(p => l.includes(p))).map(d => d.nombre) : []
}

const NO_PUDE = ["No lo pude probar"]
// Prueba guiada. Cada nivel suma herramientas. Opción: [respuesta, detalle que anota sola]
export const PRUEBAS = [
  { id: "encendido", nivel: 1, icono: "⏻", nombre: "Encendido", titulo: "Tocá el botón de encendido", como: "Mantenelo apretado 10 segundos. Mirá si aparece el logo, si vibra o si suena.",
    opciones: [["Enciende"], ["Vibra o suena, sin imagen", "No da imagen"], ["Se reinicia solo", "Se reinicia solo"], ["Se apaga solo", "Se apaga solo"], ["Queda en el logo", "Queda en el logo"], ["No enciende", "No enciende"], NO_PUDE] },
  { id: "carga", nivel: 1, icono: "🔌", nombre: "Al enchufarlo", titulo: "Enchufalo con el tester USB", como: "Poné el tester (el medidor) entre el cargador y el cable. Esperá un minuto y mirá si el teléfono muestra que está cargando.",
    opciones: [["Carga"], ["Carga si muevo el cable", "No carga"], ["No carga", "No carga"], NO_PUDE] },
  { id: "tacto", nivel: 1, icono: "👆", nombre: "Tacto", prendido: true, titulo: "Probá el tacto", como: "Pedile al cliente que lo desbloquee. Mantené apretado un ícono y arrastralo por toda la pantalla, hasta los bordes. Si se suelta en un lugar, ahí falla.",
    opciones: [["Responde en toda la pantalla"], ["Falla una parte", "No responde al tacto"], ["No responde", "No responde al tacto"], NO_PUDE] },
  { id: "consumo", nivel: 2, icono: "⚡", nombre: "Consumo en el tester", numero: true, titulo: "Leé cuánto consume en el tester", como: "En la pantalla del tester, el número que termina en A (amperes) es la corriente que toma el teléfono. Escribilo como lo ves." },
  { id: "usb", nivel: 2, icono: "💻", nombre: "Computadora", titulo: "Conectalo a la computadora", como: "Con un cable que pase datos. Mirá si la computadora hace el sonido o muestra el teléfono, aunque tenga la pantalla negra.",
    opciones: [["Lo detecta"], ["No lo detecta"], NO_PUDE] },
  { id: "senal", nivel: 2, icono: "📶", nombre: "Señal y Wi-Fi", prendido: true, titulo: "Fijate la señal y el Wi-Fi", como: "Con el chip puesto mirá las rayitas de señal. Después entrá a Wi-Fi y fijate si aparecen redes.",
    opciones: [["Funcionan los dos"], ["No toma señal", "Sin señal"], ["No encuentra Wi-Fi", "Sin Wi-Fi ni Bluetooth"], NO_PUDE] },
  { id: "audio", nivel: 2, icono: "🎙️", nombre: "Audio", prendido: true, titulo: "Grabá un audio y escuchalo", como: "Usá la grabadora del teléfono. Si se escucha bien, andan el micrófono y el parlante.",
    opciones: [["Se escucha bien"], ["Se escucha mal o nada", "Falla el audio"], NO_PUDE] },
  { id: "camaras", nivel: 2, icono: "📷", nombre: "Cámaras", prendido: true, titulo: "Abrí las dos cámaras", como: "Probá la de atrás y la de adelante. Fijate que enfoquen y que no haya manchas.",
    opciones: [["Andan las dos"], ["Falla una", "Falla la cámara"], NO_PUDE] },
  { id: "bateria", nivel: 3, icono: "🔋", nombre: "Batería", prendido: true, titulo: "Mirá la salud de la batería", como: "iPhone: Configuración, Batería, Salud. En algunos Android está en Ajustes, Batería. Por debajo de 80% conviene ofrecer el cambio.",
    opciones: [["80% o más"], ["Menos de 80%", "Batería gastada"], NO_PUDE] },
  { id: "seguridad", nivel: 3, icono: "🔐", nombre: "Huella o cara", prendido: true, titulo: "Probá la huella o Face ID", como: "Pedile al cliente que lo desbloquee con la huella o con la cara. Si ya venía fallando, tiene que quedar anotado.",
    opciones: [["Funciona"], ["No funciona"], ["No tiene"], NO_PUDE] },
]
export const NOMBRE_NIVEL = { 1: "Básica", 2: "Con medición", 3: "Completa" }
// Sube solo con recepciones hechas a fondo, o si ya eligió un nivel más alto en su guía. El gerente ve todo
export function nivelRecepcion(guia, perfil) {
  if (puede(perfil, "administrar")) return 3
  const n = guia?.hechos?.recepcion || 0
  return Math.max(Number(guia?.admin) || 1, n >= VECES[3] ? 3 : n >= VECES[2] ? 2 : 1)
}
export function faltaParaSubir(guia, nivel) {
  return nivel > 2 ? null : { faltan: Math.max(1, VECES[nivel + 1] - (guia?.hechos?.recepcion || 0)), meta: VECES[nivel + 1], suma: PRUEBAS.filter(p => p.nivel === nivel + 1).map(p => p.nombre) }
}
// Mojado no se prende ni se enchufa. Lo que necesita pantalla y sistema aparece cuando enciende
// Con un equipo que se reinicia o se apaga se puede probar el resto mientras aguanta
const PRENDE = ["Enciende", "Se reinicia solo", "Se apaga solo"]
export const pruebasPara = (nivel, prueba = {}, mojado = false) => mojado ? [] : PRUEBAS.filter(p => p.nivel <= nivel && (!p.prendido || PRENDE.includes(prueba.encendido)))
export const pruebaCompleta = (nivel, prueba = {}, mojado = false) => mojado || pruebasPara(nivel, prueba).every(p => prueba[p.id])
// Al cambiar una respuesta se corrige también el detalle que había anotado
export function responder(prueba, estado, id, valor) {
  const p = PRUEBAS.find(x => x.id === id), de = v => p.opciones?.find(o => o[0] === v)?.[1], nueva = { ...prueba, [id]: valor }
  if (!valor) delete nueva[id]
  if (id === "encendido" && !PRENDE.includes(valor)) for (const x of PRUEBAS) if (x.prendido) delete nueva[x.id]
  const anotados = pr => PRUEBAS.map(x => x.opciones?.find(o => o[0] === pr[x.id])?.[1]).filter(Boolean)
  const quedan = anotados(nueva), sacar = anotados(prueba).filter(x => !quedan.includes(x))
  return { prueba: nueva, estado: conDetalle(sinDetalles(estado, sacar), de(valor)) }
}
const numero = v => Number(String(v ?? "").replace(",", ".").replace(/[^\d.]/g, ""))
// Orientación para quien recibe. No reemplaza al técnico
export function pista(prueba = {}) {
  const a = prueba.consumo ? numero(prueba.consumo) : null, off = ["No enciende", "Vibra o suena, sin imagen"].includes(prueba.encendido)
  if (prueba.encendido === "Vibra o suena, sin imagen" || (prueba.encendido === "No enciende" && prueba.usb === "Lo detecta")) return "El teléfono parece estar vivo: puede ser la pantalla."
  if (a === 0) return "No toma corriente. Probá con otro cable y otro cargador. Si sigue igual, puede ser el conector, la batería o la placa."
  if (off && a !== null && a < .3) return "Toma muy poca corriente: puede ser batería muy descargada o falla de placa. Dejalo 15 minutos cargando y medí de nuevo."
  if (off && a !== null) return "Toma corriente pero no enciende: puede ser la pantalla o la placa."
  if (prueba.carga === "Carga si muevo el cable") return "Suele ser el conector sucio o flojo. Mirá si tiene pelusa adentro."
  if (prueba.carga === "No carga" && prueba.usb === "Lo detecta") return "La computadora lo ve: el conector pasa datos. Puede ser la batería o el circuito de carga."
  return ""
}
// Para la orden, el PDF y el técnico
export function textoPrueba(recepcion) {
  if (!recepcion) return ""
  if (recepcion.mojado) return "No se encendió ni se enchufó porque ingresó mojado"
  return PRUEBAS.filter(p => recepcion.prueba?.[p.id]).map(p => `${p.nombre}: ${p.numero ? `${recepcion.prueba[p.id]} A` : recepcion.prueba[p.id].toLowerCase()}`).join(" · ")
}

// Acceso al teléfono: lo decide el cliente. No dejarlo limita lo que se puede probar, no le saca la garantía del trabajo hecho
export const ACCESO = {
  deja: ["Deja la clave", "El cliente autoriza a usar la clave solo para probar el equipo. Se borra del sistema al entregarlo."],
  sin_clave: ["No tiene clave", "El equipo no tiene clave. El cliente autoriza a encenderlo y usarlo solo para probarlo."],
  niega: ["No quiere dejar acceso", "El cliente prefiere no dar acceso. Sin acceso no podemos probar todas las funciones ni garantizar el funcionamiento de lo que no se pudo probar. La garantía del repuesto y del trabajo hecho se mantiene."],
}
export const TIPOS_CLAVE = ["PIN", "Contraseña", "Patrón"]
export const faltaAcceso = a => !a?.modo ? "Preguntá si deja acceso al equipo" : a.modo === "deja" && (a.tipo === "Patrón" ? a.clave.length < 4 : !a.clave?.trim()) ? (a.tipo === "Patrón" ? "Dibujá el patrón (4 puntos o más)" : "Escribí la clave del equipo") : !a.acepta ? "Falta que el cliente acepte lo del acceso" : ""
export const textoAcceso = r => r?.acceso?.modo ? ACCESO[r.acceso.modo]?.[1] || "" : ""
