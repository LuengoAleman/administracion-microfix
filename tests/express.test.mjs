import test from "node:test"
import assert from "node:assert/strict"
import { costoExpress, cuentas } from "../src/logic/express.js"
import { ordenUrgente, primeroUrgente, restante } from "../src/logic/urgencia.js"
import { cargaDe, estimadoDe, minutosDe, reloj, tocaPreguntar } from "../src/logic/trabajo.js"
import { GUIAS, guiaDe, progreso } from "../src/logic/guiaTecnica.js"
import { TIPO_REP } from "../src/config/catalogs.js"
const op = { sena_pct: 30, express: { pct: 20, minimo: 10000, sena_pct: 50 } }
test("cuentas del express", () => {
  assert.equal(costoExpress(120000, op.express), 24000); assert.equal(costoExpress(30000, op.express), 10000); assert.equal(costoExpress(null, op.express), 10000)
  assert.deepEqual(cuentas({ precio: 120000, express: true, op }), { precio: 120000, extra: 24000, total: 144000, sena: 72000, resto: 72000, pct: 50 })
  assert.equal(cuentas({ precio: 120000, express: false, op }).sena, 36000); assert.equal(cuentas({ precio: 0, express: false, op, senaFija: 5000 }).sena, 5000); assert.equal(cuentas({ precio: 0, express: true, op }).sena, 5000)
})
test("lo urgente va primero y se apaga solo", () => {
  const l = [{ id: 1, estado: "Ingresado" }, { id: 2, estado: "Ingresado", urgente: true, urgente_hasta: "2026-12-30T10:00:00Z" }, { id: 3, estado: "Ingresado", urgente: true, urgente_hasta: "2026-12-29T10:00:00Z" }, { id: 4, estado: "Listo", urgente: true }]
  assert.deepEqual([...l].sort(primeroUrgente(ordenUrgente)).map(x => x.id), [3, 2, 1, 4]); assert.equal(restante("2026-12-28T12:30:00Z", Date.parse("2026-12-28T10:00:00Z")), "quedan 2 h 30 min")
})
test("cronómetro, preguntas y carga del técnico", () => {
  const a = Date.parse("2026-12-28T12:00:00Z"), hace = m => new Date(a - m * 60000).toISOString(), t = (i, u, e = 60) => ({ operario_id: 1, reparacion_id: 9, inicio: hace(i), fin: null, ultima: hace(u), estimado: e })
  assert.equal(reloj(63.5), "1:03:30"); assert.equal(tocaPreguntar(t(10, 10), 10, a), ""); assert.equal(tocaPreguntar(t(31, 31), 31, a), "mitad"); assert.equal(tocaPreguntar(t(31, 2), 31, a), ""); assert.equal(tocaPreguntar(t(61, 30), 61, a), "vencido"); assert.equal(tocaPreguntar(t(61, 3), 61, a), "")
  const c = cargaDe({ id: 1 }, { reps: [{ id: 9, operario_id: 1, estado: "En reparación", tipo: "Batería" }], trabajos: [t(15, 5)] }, a); assert.equal(c.minutos, 20); assert.equal(c.libre, false); assert.ok(cargaDe({ id: 2 }, { reps: [] }, a).libre)
  assert.equal(estimadoDe("Batería", [{ tipo: "Batería", minutos: 27 }]), 30); assert.equal(Math.round(minutosDe([t(15, 5)], a)), 15)
})
test("cada tipo de reparación tiene guía", () => {
  for (const x of TIPO_REP.filter(x => x !== "Otro")) assert.ok(GUIAS[x], x)
  assert.ok(guiaDe("Inventado").pasos.length > 3); assert.equal(progreso("Batería", [{ reparacion_id: 1, tipo: "paso", texto: GUIAS["Batería"].pasos[0] }], 1).hechos, 1)
})
