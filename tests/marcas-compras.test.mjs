import test from "node:test"
import assert from "node:assert/strict"
import { armarMarca, resumenMarcas } from "../src/logic/marcas.js"
import { apartarParaTurnos, comprasOrdenadas, cuandoHaceFalta, repuestoTurno, SIN_MODELO } from "../src/logic/compras.js"
import { comoVerModelo, leerTelefono, modelosPorCodigo } from "../src/logic/miTelefono.js"
import { aplanar, semejantes } from "../src/logic/modelos.js"

test("tocar deja un círculo dentro de la foto y arrastrar marca la zona", () => {
  const t = armarMarca({ x: 1, y: 0 }, { x: 1, y: 0 }, "Roto")
  assert.ok(t.x + t.w <= 1 && t.y >= 0)
  const z = armarMarca({ x: .8, y: .7 }, { x: .2, y: .3 }, "Rayado")
  assert.deepEqual([z.x, z.y, z.w, z.h], [.2, .3, .6, .4])
})
test("resumen de daños para la orden", () => {
  assert.equal(resumenMarcas([{ cara: "dorso", marcas: [{ tipo: "Rayado", nota: "" }] }, { cara: "frente", marcas: [{ tipo: "Roto", nota: "esquina" }, { tipo: "Otro", nota: "sin botón" }] }]), "Frente: Roto: esquina, sin botón. Dorso: Rayado")
  assert.equal(resumenMarcas([{ cara: "frente", marcas: [] }]), "")
})
const t = (id, estado, extra = {}) => ({ id, estado, tipo: "Cambio de pantalla", marca: "Apple", modelo: "iPhone 13", inicio: "2026-12-28T13:00:00Z", cliente_nombre: "Ana", sena: 5000, ...extra })
const stock = [{ id: "s1", nombre: "Pantalla iPhone 13", categoria: "Pantallas", cantidad: 1 }]
test("la última pieza queda apartada para el primer turno confirmado", () => {
  const cat = repuestoTurno(t("x", "A confirmar"), [], []).categoria
  const st = [{ ...stock[0], categoria: cat }], uno = t("a", "Confirmado"), dos = t("b", "A confirmar")
  const libre = apartarParaTurnos(st, [uno, dos], [])
  assert.equal(repuestoTurno(uno, libre, []).estado, "ultima")
  assert.equal(repuestoTurno(dos, libre, []).estado, "comprar")
  // Confirmado el segundo, con su compra cargada, el primero sigue teniendo su pieza
  const luego = apartarParaTurnos(st, [uno, { ...dos, estado: "Confirmado" }], [{ turno_id: "b", estado: "Pendiente" }])
  assert.equal(repuestoTurno(uno, luego, []).estado, "ultima")
  assert.equal(repuestoTurno({ ...dos, modelo: SIN_MODELO }, luego, []).estado, "faltan_datos")
})
test("se compra primero lo señado y lo más urgente; sin confirmar, se espera", () => {
  const c = (id, x) => ({ id, estado: "Pendiente", cantidad: 1, created_at: "2026-12-20", descripcion: id, ...x })
  const r = (id, x) => ({ id, nro_orden: id, cliente_nombre: "C", estado: "Diagnosticando", sena: 0, ...x })
  const filas = comprasOrdenadas([c("sin", { reparacion_id: "r1" }), c("rep", {}), c("acep", { reparacion_id: "r2" }), c("turno", { turno_id: "t1" }), c("sena", { reparacion_id: "r3" }), c("caido", { turno_id: "t2", estado: "Pedido" }), c("ya", { estado: "Recibido" })],
    { reps: [r("r1"), r("r2", { presupuesto_estado: "Aceptado" }), r("r3")], pagos: { r3: 100 }, turnos: [t("t1", "Confirmado"), t("t2", "Cancelado")] })
  assert.deepEqual(filas.map(f => [f.c.id, f.grupo]), [["turno", "comprar"], ["acep", "comprar"], ["sena", "comprar"], ["rep", "reponer"], ["caido", "reponer"], ["sin", "esperar"]])
  assert.equal(cuandoHaceFalta("2026-12-27T02:00:00Z", new Date("2026-12-26T15:00:00Z")).texto, "para HOY")
  assert.equal(cuandoHaceFalta("2026-12-27T15:00:00Z", new Date("2026-12-26T15:00:00Z")).texto, "para MAÑANA")
})
test("reconoce el teléfono en uso cuando el navegador lo dice", async () => {
  assert.deepEqual(await leerTelefono({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)" }), { marca: "Apple", codigo: "" })
  assert.equal((await leerTelefono({ userAgent: "Mozilla/5.0 (Linux; Android 10; K) Chrome", userAgentData: { getHighEntropyValues: async () => ({ model: "SM-A546B" }) } })).codigo, "SM-A546B")
  assert.equal((await leerTelefono({ userAgent: "Mozilla/5.0 (Linux; Android 10; K) Chrome" })).codigo, "")
  assert.equal((await leerTelefono({ userAgent: "Mozilla/5.0 (Android 13; Mobile; rv:120.0)" })).codigo, "")
  assert.equal((await leerTelefono({ userAgent: "Mozilla/5.0 (Windows NT 10.0)" })).marca, "")
  const l = aplanar({ Samsung: [["Galaxy A54 5G", "SM-A546E"], ["Galaxy A13", "SM-A135M"], ["Galaxy A13 5G", "SM-A136U"]] })
  assert.equal(modelosPorCodigo(l, "SM-A546B")[0].modelo, "Galaxy A54 5G")
  assert.deepEqual(semejantes(l, "Samsung", "Galaxy A13").map(m => m.modelo), ["Galaxy A13 5G"])
  assert.deepEqual(semejantes(l, "Samsung", "Galaxy A54 5G"), [])
  assert.match(comoVerModelo("Apple").join(), /General/)
})
import { precioLista, ventaDe } from "../src/logic/precios.js"
test("precio por modelo: no confunde S24 con S24+ y usa A54 para A54 5G", () => {
  const p = (modelo, precio, marca = "Samsung") => ({ tipo: "Batería", marca, modelo, precio, visible: true })
  const l = [p("Galaxy S24", 1), p("Galaxy S24+", 2), p("Galaxy A54", 3), p("Galaxy A32", 4), p("Galaxy A32 5G", 5), p("Moto G60", 6, "Motorola"), { ...p("Galaxy A10", 7), visible: false }]
  const de = (m, marca = "Samsung") => precioLista(l, "Batería", marca, m)?.precio
  assert.deepEqual([de("Galaxy S24"), de("Galaxy S24+"), de("Galaxy A54 5G"), de("Galaxy A32"), de("Galaxy A32 5G"), de("moto g(60)", "Motorola"), de("Galaxy A10"), de("Galaxy Z")], [1, 2, 3, 4, 5, 6, undefined, undefined])
  assert.ok(ventaDe({ tipo: "Otro", nombre: "Revisión" }).problema === "Revisión")
})
import { armarEnvio, entregaDe, leerEnvio, notaEntrega } from "../src/logic/envios.js"
test("el envío a domicilio se guarda y se lee completo", () => {
  assert.equal(armarEnvio("ambos", " Calle 1 "), "Retirar y entregar: Calle 1"); assert.equal(armarEnvio("", "Calle 1"), "")
  assert.deepEqual(leerEnvio("Entregar: Calle 1"), { que: "Entregar", direccion: "Calle 1", entrega: true, retiro: false })
  assert.equal(leerEnvio("Calle vieja 3").retiro, true)
  assert.equal(entregaDe({ notas: `algo\n${notaEntrega("Retirar y entregar: Calle 1")}` }), "Calle 1"); assert.equal(notaEntrega("Retirar: Calle 1"), "")
})
import { recorridos } from "../src/logic/envios.js"
test("recorridos: junta retiros y entregas de la misma franja y marca atrasos", () => {
  const h = x => new Date(Date.parse("2026-12-28T11:00:00Z") + x * 3600000).toISOString(), ahora = Date.parse("2026-12-28T13:30:00Z")
  const t = (id, x) => ({ id, retiro: "Retirar y entregar: Calle 1", ...x })
  const s = recorridos([t("a", { estado: "Confirmado", retira_desde: h(11), retira_hasta: h(14), entrega_desde: h(24), entrega_hasta: h(26) }), t("b", { estado: "Cumplido", reparacion_id: "r", entrega_desde: h(11), entrega_hasta: h(14) }), t("c", { estado: "Confirmado", retira_desde: h(0), retira_hasta: h(2) }), t("d", { estado: "Cancelado", retira_desde: h(11), retira_hasta: h(14) }), t("e", { estado: "Cumplido", reparacion_id: "f", entrega_desde: h(11), entrega_hasta: h(14) })], [{ id: "r", estado: "Listo" }, { id: "f", estado: "Entregado" }], ahora)
  assert.deepEqual(s.map(x => [x.atrasado, x.paradas.map(p => p.t.id + p.que)]), [[true, ["cretiro"]], [false, ["aretiro", "bentrega"]], [false, ["aentrega"]]])
})
test("solo batería y cámara permiten «el que uso ahora»", () => {
  assert.deepEqual(["Cambio de pantalla", "Batería", "Conector de carga", "Limpieza química", "Placa / Componentes", "Cámara"].map(tipo => !!ventaDe({ tipo }).enUso), [false, true, false, false, false, true])
})
