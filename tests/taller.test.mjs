import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { aplanar, buscarModelos, mismoModelo } from "../src/logic/modelos.js"
import { buscarClientes, paso, rentabilidad } from "../src/logic/taller.js"
const lista = aplanar(JSON.parse(await readFile(new URL("../public/modelos.json", import.meta.url))))
test("buscador: el modelo esperado aparece primero", () => {
  const p = q => { const m = buscarModelos(lista, q)[0]; return `${m.marca} ${m.modelo}` }
  assert.equal(p("a54"), "Samsung Galaxy A54 5G")
  assert.equal(p("moto g32"), "Motorola moto g32")
  assert.equal(p("iphone 13"), "Apple iPhone 13")
  assert.equal(p("SM-A546E"), "Samsung Galaxy A54 5G")
  assert.equal(p("redmi note 12"), "Xiaomi Redmi Note 12")
  assert.equal(p("samsung s21"), "Samsung Galaxy S21 5G")
})
test("compara modelos sin mezclar versiones", () => { assert.ok(mismoModelo("Galaxy A54 5G", "a54 5g")); assert.ok(!mismoModelo("iPhone 13", "iPhone 13 Pro")) })
test("clientes por DNI, teléfono o nombre sin acento", () => {
  const cs = [{ id: 1, nombre: "José Pérez", dni: "30.111.222", telefono: "11 4000-1000" }, { id: 2, nombre: "Ana" }]
  for (const q of ["30111", "30.111.222", "40001000", "perez jose"]) assert.deepEqual(buscarClientes(cs, q).map(c => c.id), [1], q)
})
test("el técnico ve qué hacer y qué está en espera", () => {
  assert.equal(paso({ estado: "Ingresado" }).grupo, "hacer")
  assert.equal(paso({ estado: "En reparación" }, { estado: "Pedido" }).grupo, "espera")
  assert.equal(paso({ estado: "En reparación" }, { estado: "No se consigue" }).grupo, "hacer")
  assert.equal(paso({ estado: "Presupuestado", presupuesto_estado: "Rechazado" }).grupo, "hacer")
})
test("rentabilidad por tipo", () => {
  const r = (tipo, t, c, d) => ({ estado: "Entregado", tipo, precio_total: t, costo_pieza: c, fecha: "2026-12-01", fecha_entrega: d })
  assert.deepEqual(rentabilidad([r("Batería", 100, 40, "2026-12-02"), r("batería ", 200, 60, "2026-12-04")]), [{ tipo: "Batería", n: 2, promedio: 100, dias: 2 }])
})
test("con el diagnóstico listo, el precio lo pone quien atiende y el técnico espera", () => {
  const r = { estado: "Diagnosticando", a_cotizar: true }
  assert.equal(paso(r, null, true).accion, "Poner precio"); assert.equal(paso(r).grupo, "espera"); assert.equal(paso({ estado: "Diagnosticando" }).accion, "Cargar diagnóstico")
})
