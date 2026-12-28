import test from "node:test"
import assert from "node:assert/strict"
import { cuandoRecordar, linkRepuesto, plantillaBusqueda, proveedoresPara, telefonoLimpio } from "../src/logic/proveedores.js"
import { masImportante, NIVELES_AVISO, TONOS } from "../src/logic/sonidos.js"
import { compraAbierta, llegadaDe } from "../src/logic/compras.js"
import { informesGuardia } from "../src/logic/guardia.js"
test("la web del proveedor abre con el repuesto buscado", () => {
  const abre = (u, t) => linkRepuesto(plantillaBusqueda(u), t)
  assert.equal(abre("https://listado.mercadolibre.com.ar/iphone-12#D[A:iphone%2012]", "Pantalla Samsung A54"), "https://listado.mercadolibre.com.ar/Pantalla-Samsung-A54#D[A:Pantalla-Samsung-A54]")
  assert.equal(abre("https://x.com/?s=iphone+12&t=a", "Módulo A&B"), "https://x.com/?s=M%C3%B3dulo+A%26B&t=a"); assert.equal(abre("https://x.com/b?q=iphone%2012", "a b"), "https://x.com/b?q=a%20b")
  assert.ok(plantillaBusqueda("https://x.com/").error); assert.ok(plantillaBusqueda("javascript:iphone12").error); assert.equal(plantillaBusqueda("").buscar, null)
  assert.equal(linkRepuesto({ web: "https://x.com/" }, "z"), "https://x.com/")
})
test("primero los proveedores de esa categoría", () => {
  const l = [{ nombre: "Z", activo: true, categorias: ["Baterías"] }, { nombre: "B", activo: true, categorias: [] }, { nombre: "A", activo: true, categorias: ["Pantallas"] }, { nombre: "X", activo: false, categorias: ["Pantallas"] }]
  assert.deepEqual(proveedoresPara(l, "Pantallas").map(p => p.nombre), ["A", "B", "Z"]); assert.equal(telefonoLimpio("+54 9 11 2345-6789"), "1123456789")
})
test("los recordatorios por día suenan a las 10 de Argentina", () => {
  assert.equal(cuandoRecordar("1d", new Date("2026-12-28T04:30:00Z")), "2026-12-29T13:00:00.000Z"); assert.equal(cuandoRecordar("3h", new Date("2026-12-28T12:00:00Z")), "2026-12-28T15:00:00.000Z")
})
test("cada aviso tiene su sonido y manda el más importante", () => {
  assert.deepEqual(Object.keys(TONOS).sort(), Object.keys(NIVELES_AVISO).sort()); assert.equal(new Set(Object.values(TONOS).map(t => JSON.stringify(t.notas))).size, 4)
  assert.equal(masImportante([{ nivel: "info" }, { nivel: "urgente" }, { nivel: "compra" }]).nivel, "urgente")
})
test("compras: llegadas y cerradas", () => {
  assert.equal(compraAbierta({ estado: "Cancelada" }), false); assert.match(llegadaDe({ estado: "Pedido", llega_el: "2026-12-01" }, "2026-12-28").texto, /Atrasado/); assert.equal(llegadaDe({ estado: "Pedido", llega_el: "2026-12-28" }, "2026-12-28").texto, "Llega hoy")
})
test("informes de guardia, aparte de los turnos comunes", () => {
  const r = (id, h, estado, info) => ({ id, estado, info_cliente: info, created_at: new Date(1e12 - h * 3600000).toISOString() }), reps = [r(1, 20, "Diagnosticando"), r(2, 5, "Presupuestado", "ok"), r(3, 1, "Ingresado")]
  const x = informesGuardia([{ guardia: true, reparacion_id: 1 }, { guardia: true, reparacion_id: 2 }, { guardia: false, reparacion_id: 3 }], reps, 1e12)
  assert.deepEqual(x.deben.map(d => [d.r.id, d.horas]), [[1, 4]]); assert.deepEqual(x.entregados.map(d => d.r.id), [2])
})
