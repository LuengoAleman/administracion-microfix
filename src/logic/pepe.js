import { puede, puedeVer } from "./acceso.js"
import { TAREAS } from "./guia.js"
import { GUIAS } from "./guiaTecnica.js"
import { PUESTOS, SITUACIONES } from "./situaciones.js"
// Todo lo que sabe Pepe: acciones que llevan a su pantalla, situaciones, trabas del taller, glosario y lo que sumó el equipo
export { PUESTOS }
export const CLASES = { accion: ["👉", "Cómo se hace"], situacion: ["💬", "Situaciones"], termino: ["📖", "Glosario"], equipo: ["👥", "Del equipo"] }
export const SECCIONES = { tareas: "Mis tareas", ingreso: "Ingresar equipo", agenda: "Turnos", envios: "Envíos", guardia: "Guardia 24 h", dashboard: "General", reps: "Reparaciones", compras: "Compras", caja: "Caja", clients: "Clientes", ops: "Operarios", stock: "Stock", finanzas: "Finanzas", versiones: "Versión", empresa: "Mi empresa", config: "Precios y turnos", equipo: "Usuarios", guia: "Mi guía", cuenta: "Mi cuenta" }
const A = (titulo, tab, claves, pasos, extra = {}) => ({ id: `accion-${titulo}`, clase: "accion", titulo, tab, claves, pasos, ...extra })
const GERENTE = p => p.rol === "gerente"
const ACCIONES = [
  A("Agregar un proveedor", "compras", "proveedor proveedores nuevo cargar sumar vendedor whatsapp web comprar", ["Se abre la lista de proveedores.", "Tocá «+ Proveedor» y cargá el nombre y su WhatsApp o su página.", "Marcá qué le comprás: así aparece solo en esos repuestos."], { foco: "proveedores", quien: GERENTE, dice: "Los proveedores los carga el gerente." }),
  A("Agregar un cliente", "clients", "cliente nuevo cargar sumar registrar dni", ["Se abre el formulario.", "Cargá nombre, DNI y celular: con esos dos datos el cliente entra a ver su orden.", "Tocá «Guardar»."], { foco: "nuevo" }),
  A("Agregar un repuesto al stock", "stock", "repuesto stock producto nuevo cargar sumar inventario pieza", ["Se abre el formulario.", "Cargá nombre, categoría, modelos y cantidad.", "El mínimo es la cantidad con la que te avisa que falta."], { foco: "nuevo", quien: p => puede(p, "stock"), dice: "El stock lo carga quien tiene el permiso de Stock. Vos podés verlo." }),
  A("Pedir un repuesto que falta", "tareas", "necesito falta repuesto pedir pantalla modulo bateria", ["Tocá «Necesito un repuesto» y escribí cuál.", "Le llega a quien compra. Cuando llegue, te avisa la campana."]),
  A("Mandar a buscar un repuesto", "compras", "mandar buscar mensajero repuesto proveedor retirar", ["Abrí el repuesto y tocá «Mandar a buscar».", "Poné la dirección y quién va."]),
  A("Hacer un retiro o una entrega", "envios", "retiro entrega mensajero envio foto fachada domicilio viaje traslado confirmar", ["Tocá «Estoy saliendo».", "Al llegar sacá las tres fotos: frente del lugar, frente y dorso del teléfono.", "Tocá «Confirmar». El cliente las acepta desde su orden."]),
  A("Marcar una orden urgente", "reps", "urgente prioridad fuego apurado primero", ["Buscá la orden y tocá «🔥 Urgente».", "Poné el motivo y la hora límite.", "Le avisa al técnico y a compras."]),
  A("Imprimir o mandar la orden", "reps", "imprimir orden pdf ticket termica etiqueta qr impresora", ["Buscá la orden y tocá «Orden y fotos».", "Elegí PDF, térmica o etiqueta."]),
  A("Cambiar los precios", "config", "precio precios lista aumentar cambiar bateria pantalla modelo", ["Bajá hasta la lista de precios.", "Buscá el modelo, o subí todo un porcentaje."], { quien: GERENTE, dice: "Los precios los cambia el gerente." }),
  A("Cambiar los horarios de turnos", "config", "horario horarios dias turnos cerrado feriado agenda atencion", ["Marcá los días y las horas.", "Los días cerrados se cargan aparte.", "Guardá: la web se actualiza en el momento."], { quien: GERENTE, dice: "Los horarios los cambia el gerente." }),
  A("Sumar una persona al equipo", "equipo", "usuario usuarios empleado nuevo invitar persona acceso clave rol permiso", ["Tocá «+ Invitar persona».", "Cargá su correo, el rol y qué operario es.", "Le llega un correo para crear su contraseña."], { foco: "nuevo", quien: GERENTE, dice: "Los usuarios los suma el gerente." }),
  A("Cambiar el logo y los datos del taller", "empresa", "logo empresa cuit direccion telefono redes instagram pago link", ["Subí el logo y completá los datos.", "Salen en la web, en la orden y en el PDF."], { quien: GERENTE, dice: "Los datos del taller los cambia el gerente." }),
  A("Poner técnico de guardia", "guardia", "guardia turno mojado tecnico noche apagar activar", ["Elegí quién atiende, o «Nadie» para apagarla."]),
  A("Ver cuánto se ganó", "finanzas", "ganancia ingresos gastos finanzas mes plata", ["Elegí el mes.", "Los gastos se cargan ahí mismo."], { dice: "Las finanzas las ve el gerente o quien tenga ese permiso." }),
  A("Cambiar mi contraseña", "cuenta", "contraseña clave password cambiar cuenta celular", ["Escribí la nueva dos veces. Mínimo 10 caracteres, con letras y números."]),
]
const T = (titulo, texto, claves = "", tab) => ({ id: `termino-${titulo}`, clase: "termino", titulo, texto, claves, tab })
const TERMINOS = [
  T("Alias", "Nombre corto para transferir plata sin escribir los 22 números de la cuenta.", "cbu cvu transferencia seña"),
  T("Área", "Sector que tiene el equipo ahora: recepción, microelectrónica, remanufactura, cambio de piezas, envío o retiro.", "sector tablero", "dashboard"),
  T("Cierre de caja", "Contar la plata del día y compararla con lo cobrado en la app.", "caja diferencia arqueo", "caja"),
  T("Comprobante", "La captura o el PDF de la transferencia. Sirve de aviso, pero hay que mirar que la plata haya entrado.", "transferencia seña captura", "agenda"),
  T("Consumo", "Corriente que toma el equipo de la fuente. Ayuda a saber si hay un corto o si arranca.", "fuente miliamperes amperes medir"),
  T("Corto", "Camino que la corriente no tendría que tener. Suele calentar una pieza de la placa.", "cortocircuito placa caliente"),
  T("Dorso", "La parte de atrás del teléfono.", "atras tapa foto"),
  T("Entregado sin reparación", "El cliente se lleva el equipo sin arreglar: no aceptó o no se podía.", "cancelar devolver irreparable", "reps"),
  T("Estado", "En qué paso está la orden: recibido, diagnosticando, presupuestado, en reparación, reparado o irreparable, y retirado.", "paso orden", "reps"),
  T("Express", "El cliente paga un extra para que su equipo pase primero. Los lugares por día son limitados.", "urgente prioridad rapido recargo", "agenda"),
  T("Externo", "Técnico de afuera al que le mandás un equipo.", "tercerizar afuera", "ops"),
  T("Fachada", "El frente de la casa o el local. El mensajero le saca una foto para probar que fue.", "frente casa foto mensajero", "envios"),
  T("Flex", "Cable plano y finito que une la pantalla, la batería o un botón con la placa.", "cable cinta conector"),
  T("Gremio", "Otros técnicos y locales que te mandan equipos. Tienen precio especial.", "colega local tecnico descuento", "clients"),
  T("Guardia", "Atención las 24 horas para equipos mojados, con pago antes de salir.", "mojado agua urgencia", "guardia"),
  T("IMEI", "Número único de cada teléfono, de 15 cifras. Se ve marcando *#06#.", "serie numero identificar", "ingreso"),
  T("Informe", "Lo que lee el cliente sobre su equipo: qué tenía y qué se hizo.", "diagnostico texto cliente", "tareas"),
  T("Limpieza química", "Sacar la humedad y el óxido de la placa de un equipo mojado.", "mojado agua sulfato oxido"),
  T("Módulo", "La pantalla completa: vidrio, imagen y táctil, todo junto.", "pantalla display vidrio"),
  T("Diagnóstico", "Qué tenía el equipo y qué se hizo. Lo lee solo el equipo de trabajo y hace falta para marcar «Reparado».", "nota interna privado", "tareas"),
  T("Orden", "La ficha de un equipo desde que entra hasta que se va. Tiene un número único.", "numero reparacion ficha", "reps"),
  T("Presupuesto", "El precio que se le pasa al cliente. No se avanza hasta que acepta.", "precio aceptar", "tareas"),
  T("QR", "Cuadrado con puntos que se lee con la cámara. En la orden, lleva al estado del equipo.", "codigo etiqueta escanear"),
  T("Remanufactura", "Cambiar solo el vidrio y recuperar la pantalla original.", "vidrio laminar"),
  T("Repuesto reservado", "Está en el stock, pero ya es de una orden o de un turno.", "apartado stock", "stock"),
  T("Scrap", "Equipo para desarmar y usar sus piezas. En castellano: chatarra o donante.", "chatarra donante desarme", "tareas"),
  T("Seña", "Parte del precio que se paga antes, para guardar el lugar.", "adelanto anticipo pago", "agenda"),
  T("Stock mínimo", "Cuando queda esa cantidad o menos, la app avisa que hay que comprar.", "falta reponer", "stock"),
  T("Traslado", "El viaje del equipo entre la casa del cliente y el local. Se cierra cuando el cliente acepta las fotos.", "envio retiro mensajero", "envios"),
]
// Las guías que ya existían entran acá, para no tener la misma ayuda en dos lados
const DE_GUIA = TAREAS.map(t => ({ id: `accion-${t.id}`, clase: "accion", titulo: t.titulo, tab: t.tab, claves: `${t.pregunta}`, pasos: t.pasos, ojo: t.error }))
const DE_TALLER = Object.entries(GUIAS).flatMap(([tipo, g]) => g.trabas.map(([t, pasos]) => ({ id: `traba-${tipo}-${t}`, clase: "situacion", puesto: "tecnico", titulo: `${tipo}: ${t.charAt(0).toLowerCase()}${t.slice(1)}`, claves: "", pasos })))
export const BASE = [...ACCIONES, ...DE_GUIA, ...SITUACIONES.map(s => ({ ...s, clase: "situacion" })), ...DE_TALLER, ...TERMINOS]
export const delEquipo = consultas => consultas.filter(c => c.estado === "Publicada").map(c => ({ id: c.id, c, clase: "equipo", titulo: c.titulo, texto: c.respuesta, claves: c.detalle, detalle: c.detalle, tab: c.seccion, puesto: c.puesto, votos: c.sirvio?.length || 0 }))
export const modera = perfil => perfil.rol === "gerente" || puede(perfil, "administrar")
// Si puede entrar a la pantalla, Pepe lo lleva. Si no, le dice quién lo hace
export function destino(e, perfil) {
  if (!e.tab) return {}
  if (puedeVer(e.tab, perfil) && (!e.quien || e.quien(perfil))) return { tab: e.tab, foco: e.foco }
  return { dice: e.dice || (e.clase === "accion" ? `Eso se hace en ${SECCIONES[e.tab]}. Pedíselo a quien tenga ese permiso.` : "") }
}
const VACIAS = new Set("que como con para por los las una uno del mis tengo muy hay esta este esto cuando donde porque mucho mucha hago hacer puedo quiero necesito sobre busco buscando quien significa pepe".split(" "))
const limpio = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
const SUMAR = /^(agreg|sumar|cargar|anadi|nuevo|nueva|crear|alta)/
// Raíz simple: "tornillos" y "tornillo", o "demoro" y "demora", cuentan como lo mismo. Agregar, cargar y crear también
const palabras = t => (limpio(t).match(/[a-z0-9]{2,}/g) || []).filter(p => (p.length > 2 || p === "qr") && !VACIAS.has(p)).map(p => SUMAR.test(p) ? "+" : p.length > 5 ? p.slice(0, 5) : p.replace(/s$/, ""))
export function buscar(texto, consultas, puesto) {
  const b = [...new Set(palabras(texto))]; if (!b.length) return []
  const solo = b.every(p => p === "+")
  return [...delEquipo(consultas), ...BASE].map(e => {
    const t = palabras(e.titulo), c = new Set(palabras(`${e.claves || ""}`))
    const suma = b.reduce((a, p) => a + (t.includes(p) ? 3 : c.has(p) ? 1.5 : 0) * (p === "+" ? .5 : 1), 0), fuerte = solo || b.some(p => p !== "+" && (t.includes(p) || c.has(p)))
    // Un título corto que coincide entero vale más que uno largo que coincide en parte
    const exacto = t.length && t.every(p => b.includes(p)) ? 2 : 0
    return { e, n: suma && fuerte ? suma + exacto + (e.puesto === puesto ? .7 : 0) + (e.clase === "accion" ? .4 : 0) + Math.min(1, (e.votos || 0) / 5) : 0 }
  }).filter(x => x.n >= 1.5).sort((a, b) => b.n - a.n).map(x => x.e)
}
// Sección que propone Pepe para lo que escribió alguien; quien revisa la confirma
export const seccionSugerida = texto => buscar(texto, [], "").find(e => e.tab)?.tab || ""
