import test from "node:test"
import assert from "node:assert/strict"
import { areaAlCambiarEstado, areaPorTipo, elegirOperario, estaDemorada, estadosPara, novedadesPendientes } from "../src/logic/areas.js"
import { buscarCliente } from "../src/logic/clientes.js"
import { getFinanceStats } from "../src/logic/finanzas.js"
import { consultarRepuesto, esCompatible } from "../src/logic/repuestos.js"
import { today } from "../src/utils/formatters.js"

const ahora = new Date("2026-12-20T12:00:00Z").getTime()
const hace = d => new Date(ahora - d * 86400000).toISOString()

test("cada tipo va a su área", () => {
  assert.equal(areaPorTipo("Placa / Componentes"), "microelectronica")
  assert.equal(areaPorTipo("Cambio de vidrio"), "remanufactura")
  assert.equal(areaPorTipo("Batería"), "piezas")
  assert.equal(areaPorTipo("algo raro"), "recepcion")
  const casos = { "Cambio de Bateria": "piezas", "microfono": "piezas", "Boton power ": "piezas", "Microsoldadura": "microelectronica", "ic de carga": "microelectronica", "Mojado": "microelectronica", "Señal ": "microelectronica", "goilpe oplaca": "microelectronica", "limpieza": "recepcion" }
  for (const [t, a] of Object.entries(casos)) assert.equal(areaPorTipo(t), a, t)
})
test("se pone en rojo a los 3 días y no antes", () => {
  assert.equal(estaDemorada({ estado: "Ingresado", area_desde: hace(2.9) }, ahora), false)
  assert.equal(estaDemorada({ estado: "Ingresado", area_desde: hace(3) }, ahora), true)
  assert.equal(estaDemorada({ estado: "Entregado", area_desde: hace(30) }, ahora), false)
})
test("lista pasa a retiro y si vuelve regresa a su área", () => {
  assert.equal(areaAlCambiarEstado({ area: "piezas", tipo: "Batería" }, "Listo"), "retiro")
  assert.equal(areaAlCambiarEstado({ area: "retiro", tipo: "Batería" }, "En reparación"), "piezas")
})
test("asigna al titular con menos carga y no al asistente", () => {
  const ops = [{ id: "a", area: "piezas", rol: "Asistente" }, { id: "b", area: "piezas", rol: "Técnico" }, { id: "c", area: "piezas", rol: "Técnico" }]
  assert.equal(elegirOperario(ops, [{ operario_id: "b", estado: "Ingresado" }], "piezas"), "c")
  assert.equal(elegirOperario(ops, [], "envio", "b"), "b")
})
test("recordatorio de novedades a los 3 días", () => {
  const reps = [{ id: 1, estado: "Ingresado", created_at: hace(5) }, { id: 2, estado: "Ingresado", created_at: hace(5), ultima_novedad: hace(1) }]
  assert.deepEqual(novedadesPendientes(reps, ahora).map(r => r.id), [1])
})
test("no confunde modelos parecidos", () => {
  assert.equal(esCompatible({ nombre: "Pantalla iPhone 13 Pro" }, "iPhone 13"), false)
  assert.equal(esCompatible({ nombre: "Pantalla iPhone 13 negra" }, "iPhone 13"), true)
  assert.equal(esCompatible({ nombre: "Pantalla Samsung A54" }, "A5"), false)
  assert.equal(esCompatible({ nombre: "Pantalla Samsung A54" }, "Galaxy A54"), true)
  assert.equal(esCompatible({ nombre: "Batería Samsung A54" }, "Galaxy A54 5G"), true)
  assert.equal(esCompatible({ nombre: "Pantalla A13 4G" }, "Galaxy A13 5G"), false)
  assert.equal(esCompatible({ nombre: "Módulo", modelos: "iPhone 13, iPhone 14" }, "iphone 14"), true)
})
test("stock: hay, última, comprar y reservas", () => {
  const s = [{ id: "s", categoria: "Baterías", nombre: "Batería A54", cantidad: 2 }]
  const pedido = { tipo: "Batería", marca: "Samsung", modelo: "A54" }
  const rep = id => ({ id, stock_id: "s", estado: "Ingresado" })
  assert.equal(consultarRepuesto(pedido, s, []).estado, "hay")
  assert.equal(consultarRepuesto(pedido, s, [rep(1)]).estado, "ultima")
  assert.equal(consultarRepuesto(pedido, s, [rep(1), rep(2)]).estado, "comprar")
  assert.equal(consultarRepuesto({ ...pedido, id: 2, stock_id: "s" }, s, [rep(1), rep(2)]).estado, "ultima")
  assert.equal(consultarRepuesto({ ...pedido, sin_repuesto: true }, [], []).estado, "no_lleva")
})
test("dos clientes con el mismo nombre no se mezclan", () => {
  const cs = [{ id: 1, nombre: "Juan Pérez", telefono: "1122223333" }, { id: 2, nombre: "Ana", telefono: "1", dni: "30.111.222" }]
  assert.equal(buscarCliente({ cliente_nombre: "Juan Pérez", cliente_tel: "1199998888" }, cs), null)
  assert.equal(buscarCliente({ cliente_nombre: "juan pérez", cliente_tel: "11 2222-3333" }, cs).id, 1)
  assert.equal(buscarCliente({ cliente_nombre: "Ana María", cliente_dni: "30111222" }, cs).id, 2)
})
test("finanzas: mes de entrega y repuesto restado una sola vez", () => {
  const reps = [{ estado: "Entregado", fecha: "2026-08-30", fecha_entrega: "2026-09-02", precio_total: 1000, costo_pieza: 300 }]
  const g = [{ fecha: "2026-09-01", monto: 300, categoria: "Repuesto" }, { fecha: "2026-09-01", monto: 100, categoria: "Alquiler" }]
  assert.equal(getFinanceStats(reps, g, "2026-08").ingresos, 0)
  assert.equal(getFinanceStats(reps, g, "2026-09").gananciaNeta, 600)
})
test("a las 22 h de Argentina sigue siendo hoy", () => assert.equal(today(new Date("2026-12-26T01:00:00Z")), "2026-12-25"))
test("cada uno cambia solo sus estados", () => {
  const tec = { rol: "tecnico", operario_id: "t" }, asis = { rol: "asistente" }, r = (estado, x) => ({ estado, operario_id: "t", ...x })
  assert.deepEqual(estadosPara(r("Diagnosticando"), tec), ["Diagnosticando", "En reparación", "Listo", "Sin solución"])
  assert.deepEqual(estadosPara(r("Diagnosticando"), asis), ["Diagnosticando"])
  assert.deepEqual(estadosPara(r("Listo"), asis), ["Listo", "Listo para retirar", "Cliente notificado", "Entregado"])
  assert.deepEqual(estadosPara(r("Listo para retirar"), tec), ["Listo para retirar"])
  assert.deepEqual(estadosPara(r("Diagnosticando", { operario_id: "otro" }), tec), ["Diagnosticando"])
  assert.equal(estadosPara(r("Ingresado"), { rol: "gerente" }).length, 9)
})
