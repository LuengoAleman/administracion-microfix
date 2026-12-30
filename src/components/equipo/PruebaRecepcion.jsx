import { useState } from "react"
import { faltaParaSubir, NOMBRE_NIVEL, pista, pruebasPara } from "../../logic/recepcion.js"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"
// Prueba guiada: una por vez, con el cómo a la vista. Lo ya probado queda en un renglón y se puede corregir
export function PruebaRecepcion({ nivel, guia, prueba, mojado, onResponder }) {
  const lista = pruebasPara(nivel, prueba, mojado), falta = lista.find(p => !prueba[p.id])
  const [abierta, setAbierta] = useState(null)
  const [num, setNum] = useState("")
  const actual = lista.find(p => p.id === abierta) || falta, hechas = lista.filter(p => prueba[p.id]).length, sube = faltaParaSubir(guia, nivel), ayuda = nivel > 1 && pista(prueba)
  const contestar = (p, v) => { onResponder(p.id, v); setAbierta(null); setNum("") }
  const caja = { border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, marginBottom: 14 }
  if (mojado) return <div role="note" style={{ ...caja, border: "1px solid #22b8cf" }}><b>💧 Está mojado: no lo prendas ni lo enchufes</b><div style={{ marginTop: 4 }}>Con humedad adentro, la corriente puede arruinar la placa. Dejalo apagado y pasáselo al técnico cuanto antes. La prueba se saltea y queda anotado.</div></div>
  return <section aria-label="Prueba de recepción" style={caja}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><b>Prueba con el cliente</b><span style={{ fontSize: 13, color: hechas === lista.length ? "#35d07f" : "var(--c-sub,#a3a9bf)" }}>{hechas === lista.length ? "✓ Completa" : `${hechas} de ${lista.length}`} · {NOMBRE_NIVEL[nivel]}</span></div>
    {lista.filter(p => prueba[p.id] && p !== actual).map(p => <button key={p.id} type="button" title="Tocalo para corregir" onClick={() => { setAbierta(p.id); setNum(p.numero ? prueba[p.id] : "") }} style={{ display: "flex", gap: 8, width: "100%", textAlign: "left", background: "none", border: "none", borderBottom: `1px solid ${C.border}`, color: C.text, padding: "9px 0", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}><span aria-hidden="true">{p.icono}</span><span style={{ flex: 1 }}>{p.nombre}</span><b>{prueba[p.id]}{p.numero && " A"}</b></button>)}
    {actual && <div style={{ background: C.surface2, borderRadius: 8, padding: 14, marginTop: 10 }}>
      <div style={{ fontSize: 17, fontWeight: 800 }}>{actual.icono} {actual.titulo}</div>
      <p style={{ margin: "6px 0 12px", lineHeight: 1.5 }}>{actual.como}</p>
      {actual.numero ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><input aria-label="Amperes del tester" inputMode="decimal" value={num} maxLength={5} placeholder="0,85" onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (/\d/.test(num)) contestar(actual, num) } }} onChange={e => setNum(e.target.value.replace(/[^\d.,]/g, ""))} style={{ ...inputStyle, width: 110, fontSize: 18, padding: 10 }} /> A
        <button type="button" disabled={!/\d/.test(num)} onClick={() => contestar(actual, num)} style={{ ...ghostButtonStyle, color: C.text, padding: "11px 14px", opacity: /\d/.test(num) ? 1 : .5 }}>Anotar</button></div>
        : <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actual.opciones.map(([o]) => <button key={o} type="button" aria-pressed={prueba[actual.id] === o} onClick={() => contestar(actual, o)} style={{ ...ghostButtonStyle, color: C.text, padding: "12px 14px", fontSize: 14, ...(prueba[actual.id] === o ? { border: `1px solid ${C.accent}` } : {}) }}>{o}</button>)}</div>}
      {actual.numero && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 8 }}>Con la batería casi llena también marca poco. ¿No tenés tester? Dejalo sin anotar y seguí.</div>}
    </div>}
    {ayuda && <p style={{ margin: "12px 0 0" }}>💡 <b>Pista:</b> {ayuda} <span style={{ color: "var(--c-sub,#a3a9bf)" }}>Es una orientación, lo confirma el técnico.</span></p>}
    {sube && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 12 }}>🔒 Con {sube.faltan} {sube.faltan === 1 ? "recepción completa" : "recepciones completas"} más se te habilita: {sube.suma.join(", ").toLowerCase()}.</div>}
  </section>
}
