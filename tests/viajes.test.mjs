import test from "node:test"
import assert from "node:assert/strict"
import { inicioDe, permisosDe, puedeVer } from "../src/logic/acceso.js"
import { buscarAyuda, PUESTOS, SITUACIONES } from "../src/logic/situaciones.js"
import { fotosQueLleva, ordenarViajes, vieneAlLocal } from "../src/logic/viajes.js"
test("el mensajero entra a Envíos y no ve órdenes, clientes ni caja", () => {
  const p = { rol: "mensajero" }
  assert.equal(inicioDe(p), "envios"); assert.deepEqual(permisosDe(p), ["envios"])
  for (const t of ["reps", "clients", "caja", "agenda", "compras", "finanzas"]) assert.equal(puedeVer(t, p), false)
  assert.equal(puedeVer("envios", { rol: "tecnico" }), false); assert.equal(puedeVer("ayuda", { rol: "tecnico" }), true)
})
test("la ayuda encuentra con las palabras de la gente", () => {
  const f = (t, p) => buscarAyuda(t, SITUACIONES, p)[0]?.titulo
  assert.equal(f("tengo mi mesa desordenada", "tecnico"), "Tengo la mesa desordenada")
  assert.equal(f("me demoro mucho en tareas de placa", "tecnico"), "Me demoro mucho en una tarea")
  assert.equal(f("toco timbre y no atienden", "mensajero"), "Llegué y no me atienden")
  assert.equal(f("la caja no cierra", "asistente"), "La caja no me cierra")
  assert.equal(f("bateria inflada", "asistente"), "La batería está hinchada o caliente")
  assert.equal(buscarAyuda("xyzzy", SITUACIONES).length, 0); assert.equal(buscarAyuda("que hago", SITUACIONES).length, 0)
  for (const p of Object.keys(PUESTOS)) assert.ok(SITUACIONES.filter(s => s.puesto === p).length >= 8)
})
test("fotos y orden de los viajes", () => {
  assert.equal(fotosQueLleva({ tipo: "retiro" }).length, 3); assert.equal(fotosQueLleva({ tipo: "compra" }).length, 1)
  assert.deepEqual(ordenarViajes([{ id: 1, desde: "2027-01-01" }, { id: 2, prioridad: true, desde: "2027-01-02" }, { id: 3, mensajero: "yo", desde: "2027-01-03" }], "yo").map(v => v.id), [3, 2, 1])
  assert.equal(vieneAlLocal({ tipo: "retiro", confirmado_el: "x" }), true); assert.equal(vieneAlLocal({ tipo: "retiro", confirmado_el: "x", recibido_el: "y" }), false)
})
