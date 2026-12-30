import test from "node:test"
import assert from "node:assert/strict"
import { TIPO_REP } from "../src/config/catalogs.js"
import { areaPorTipo, reglaTipo } from "../src/logic/areas.js"
import { guiaDe } from "../src/logic/guiaTecnica.js"
import { alternarDano, DANOS, leerEstado, SIN_DANOS } from "../src/logic/marcas.js"
import { detallesDe, faltaAcceso, faltaParaSubir, nivelRecepcion, pista, pruebaCompleta, PRUEBAS, pruebasPara, reparacionesDe, responder, sinReparar, SUGIERE, textoAcceso, textoPrueba, unirReparaciones } from "../src/logic/recepcion.js"
import { consultarRepuesto } from "../src/logic/repuestos.js"
import { estimadoDe } from "../src/logic/trabajo.js"

test("cada propuesta y cada detalle de la prueba existen", () => {
  for (const [d, l] of Object.entries(SUGIERE)) { assert.ok(DANOS.includes(d), d); for (const t of l) assert.ok(TIPO_REP.includes(t), t) }
  for (const p of PRUEBAS) for (const [, d] of p.opciones || []) if (d) assert.ok(DANOS.includes(d), d)
})
test("sin daños a la vista convive con no carga, pero no con pantalla rota", () => {
  assert.deepEqual(alternarDano([SIN_DANOS], "No carga"), [SIN_DANOS, "No carga"])
  assert.deepEqual(alternarDano([SIN_DANOS], "Pantalla rota"), ["Pantalla rota"])
  assert.deepEqual(alternarDano(["Pantalla rota", "No carga"], SIN_DANOS), ["No carga", SIN_DANOS])
})
test("marcar un detalle no elige la reparación", () => {
  assert.deepEqual(detallesDe("Pantalla rota, Tapa rayada, botón raro").map(d => d.propone), [["Cambio de pantalla"], ["Cambio de tapa"], []])
  assert.deepEqual(sinReparar("Pantalla rota, Tapa rayada, Se cayó", "Cambio de pantalla"), ["Tapa rayada"])
  assert.deepEqual(sinReparar("Pantalla rota", "A diagnosticar"), [])
})
test("varias reparaciones: la primera manda", () => {
  const t = unirReparaciones(["Cambio de tapa", "Placa / Componentes", "Cambio de tapa"])
  assert.equal(t, "Cambio de tapa + Placa / Componentes"); assert.deepEqual(reparacionesDe(t).length, 2); assert.deepEqual(reparacionesDe("A diagnosticar"), [])
  assert.equal(areaPorTipo(t), "piezas"); assert.equal(reglaTipo(t).pieza, "Tapa trasera"); assert.equal(estimadoDe(t), 165); assert.deepEqual(guiaDe(t), guiaDe("Cambio de tapa")); assert.equal(areaPorTipo("A diagnosticar"), "microelectronica")
})
test("no confunde una tapa con un auricular del mismo modelo", () => {
  const s = [{ id: 1, nombre: "Auricular A54", categoria: "Otros", cantidad: 3 }]
  assert.equal(consultarRepuesto({ tipo: "Cambio de tapa", marca: "Samsung", modelo: "A54" }, s, []).estado, "comprar")
  assert.equal(consultarRepuesto({ tipo: "Cambio de tapa", marca: "Samsung", modelo: "A54" }, [...s, { id: 2, nombre: "Tapa A54", categoria: "Otros", cantidad: 1 }], []).item.id, 2)
})
test("la prueba anota el detalle y lo corrige si se equivocaron", () => {
  let x = responder({}, "Tapa rayada", "encendido", "No enciende"); assert.equal(x.estado, "Tapa rayada, No enciende")
  x = responder(x.prueba, x.estado, "encendido", "Enciende"); assert.equal(x.estado, "Tapa rayada")
  x = responder(x.prueba, x.estado, "tacto", "No responde"); assert.deepEqual(leerEstado(x.estado).sel, ["Tapa rayada", "No responde al tacto"])
  x = responder(x.prueba, x.estado, "encendido", "No enciende"); assert.equal(x.prueba.tacto, undefined); assert.equal(x.estado, "Tapa rayada, No enciende")
})
test("mojado no se prende ni se enchufa", () => {
  assert.deepEqual(pruebasPara(3, {}, true), []); assert.equal(pruebaCompleta(1, {}, true), true); assert.match(textoPrueba({ mojado: true }), /mojado/)
})
test("las herramientas se habilitan con recepciones completas", () => {
  const p = { rol: "asistente" }
  assert.equal(nivelRecepcion({ hechos: { recepcion: 2 } }, p), 1); assert.equal(nivelRecepcion({ hechos: { recepcion: 3 } }, p), 2); assert.equal(nivelRecepcion({ hechos: { recepcion: 15 } }, p), 3)
  assert.equal(nivelRecepcion({}, { rol: "gerente" }), 3); assert.equal(faltaParaSubir({ hechos: { recepcion: 2 } }, 1).faltan, 1); assert.equal(faltaParaSubir({}, 3), null)
  assert.deepEqual(pruebasPara(1).map(x => x.id), ["encendido", "carga"]); assert.equal(pruebasPara(1, { encendido: "Enciende" }).length, 3)
})
test("la pista lee el tester con coma", () => {
  assert.match(pista({ consumo: "0,00" }), /otro cable/); assert.match(pista({ encendido: "No enciende", consumo: "0,12" }), /poca corriente/); assert.equal(pista({ encendido: "Enciende", carga: "Carga", consumo: "1,2" }), "")
  assert.equal(textoPrueba({ prueba: { encendido: "Enciende", consumo: "0,85" } }), "Encendido: enciende · Consumo en el tester: 0,85 A")
})
test("el acceso se pregunta, y la clave nunca va en el texto de la orden", () => {
  assert.match(faltaAcceso({ modo: "", clave: "" }), /Preguntá/); assert.match(faltaAcceso({ modo: "deja", tipo: "PIN", clave: " " }), /clave/); assert.match(faltaAcceso({ modo: "deja", tipo: "Patrón", clave: "125", acepta: true }), /patrón/)
  assert.match(faltaAcceso({ modo: "niega", clave: "" }), /acepte/); assert.equal(faltaAcceso({ modo: "niega", clave: "", acepta: true }), "")
  assert.match(textoAcceso({ acceso: { modo: "niega" } }), /garantizar/); assert.equal(textoAcceso(null), ""); assert.ok(!textoAcceso({ acceso: { modo: "deja", clave: "9876" } }).includes("9876"))
})
test("se reinicia o se apaga: queda anotado, propone revisar placa y batería, y deja probar el resto", () => {
  const x = responder({}, "", "encendido", "Se reinicia solo")
  assert.equal(x.estado, "Se reinicia solo"); assert.ok(pruebasPara(1, x.prueba).some(p => p.id === "tacto"))
  assert.deepEqual(detallesDe("Se apaga solo")[0].propone, ["Batería", "Placa / Componentes"])
})
