import test from "node:test"
import assert from "node:assert/strict"
import { inicioDe, permisosDe, puedeVer } from "../src/logic/acceso.js"
import { BASE, buscar, destino, modera, SECCIONES, seccionSugerida } from "../src/logic/pepe.js"
import { fotosQueLleva, ordenarViajes, vieneAlLocal } from "../src/logic/viajes.js"
test("el mensajero entra a Envíos y no ve órdenes, clientes ni caja", () => {
  const p = { rol: "mensajero" }
  assert.equal(inicioDe(p), "envios"); assert.deepEqual(permisosDe(p), ["envios"])
  for (const t of ["reps", "clients", "caja", "agenda", "compras", "finanzas"]) assert.equal(puedeVer(t, p), false)
  assert.equal(puedeVer("envios", { rol: "tecnico" }), false); assert.equal(puedeVer("ayuda", { rol: "tecnico" }), true)
})
test("Pepe encuentra con las palabras de la gente y lleva a la pantalla", () => {
  const gerente = { rol: "gerente" }, f = (t, p) => buscar(t, [], p)[0]
  for (const t of ["agregar un proveedor", "proveedores", "cargar proveedor nuevo", "quiero sumar un proveedor"]) assert.deepEqual(destino(f(t, "administrador"), gerente), { tab: "compras", foco: "proveedores" }, t)
  assert.equal(f("agregar un cliente").tab, "clients"); assert.equal(f("cambiar el precio de una bateria").tab, "config"); assert.equal(f("nuevo usuario").tab, "equipo")
  assert.equal(f("cerrar la caja").tab, "caja"); assert.equal(f("imprimir la orden").tab, "reps")
  assert.equal(f("tengo mi mesa desordenada", "tecnico").titulo, "Tengo la mesa desordenada"); assert.equal(f("me demoro mucho en tareas de placa", "tecnico").titulo, "Me demoro mucho en una tarea")
  assert.equal(f("toco timbre y no atienden", "mensajero").titulo, "Llegué y no me atienden"); assert.equal(f("bateria hinchada", "asistente").titulo, "La batería está hinchada o caliente")
  assert.equal(f("que es gremio").titulo, "Gremio"); assert.equal(f("qr").titulo, "QR"); assert.equal(buscar("xyzzy", []).length, 0); assert.equal(buscar("que hago", []).length, 0)
})
test("Pepe no manda a una pantalla prohibida y solo usa lo publicado", () => {
  const e = buscar("agregar un proveedor", [])[0]
  assert.deepEqual(destino(e, { rol: "asistente" }), { dice: "Los proveedores los carga el gerente." }); assert.equal(destino(buscar("ver ganancia del mes", [])[0], { rol: "tecnico" }).tab, undefined)
  const c = { id: 1, titulo: "Impresora térmica trabada", respuesta: "Abrí la tapa", detalle: "", seccion: "reps", sirvio: [], estado: "Pendiente" }
  assert.notEqual(buscar("impresora termica trabada", [c])[0]?.id, 1); assert.equal(buscar("impresora termica trabada", [{ ...c, estado: "Publicada" }])[0].id, 1)
  assert.equal(new Set(BASE.map(x => x.id)).size, BASE.length); for (const x of BASE) { assert.ok(x.pasos || x.texto, x.titulo); if (x.tab) assert.ok(SECCIONES[x.tab], x.titulo) }
  assert.equal(modera({ rol: "asistente" }), false); assert.equal(modera({ rol: "tecnico", permisos: ["administrar"] }), true); assert.equal(seccionSugerida("no encuentro el proveedor"), "compras")
})
test("fotos y orden de los viajes", () => {
  assert.equal(fotosQueLleva({ tipo: "retiro" }).length, 3); assert.equal(fotosQueLleva({ tipo: "compra" }).length, 1)
  assert.deepEqual(ordenarViajes([{ id: 1, desde: "2027-01-01" }, { id: 2, prioridad: true, desde: "2027-01-02" }, { id: 3, mensajero: "yo", desde: "2027-01-03" }], "yo").map(v => v.id), [3, 2, 1])
  assert.equal(vieneAlLocal({ tipo: "retiro", confirmado_el: "x" }), true); assert.equal(vieneAlLocal({ tipo: "retiro", confirmado_el: "x", recibido_el: "y" }), false)
})
