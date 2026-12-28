import { useState } from "react"
import { Analisis, Botonera } from "../components/guia/Analisis.jsx"
import { Pasos } from "../components/guia/Ayuda.jsx"
import { puede } from "../logic/acceso.js"
import { avance, incompletas, ladosDe, LADO, NIVELES } from "../logic/guia.js"
import { C, cardStyle, ghostButtonStyle } from "../styles/theme.js"

export function MiGuia({ perfil, guia, cambiarNivel, cambiarAyuda, setTab, reps }) {
  const [rehacer, setRehacer] = useState(false)
  if (rehacer) return <Analisis perfil={perfil} onListo={n => { cambiarNivel(n); setRehacer(false) }} onDespues={() => setRehacer(false)} />
  const lados = ladosDe(perfil), datos = lados.map(l => ({ lado: l, ...avance(perfil, guia, l) }))
  const proxima = datos.filter(d => d.siguiente).sort((a, b) => a.nivel - b.nivel)[0]
  const faltan = puede(perfil, "recepcion") ? incompletas(reps) : []
  return <div style={{ maxWidth: 900, margin: "0 auto" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}><div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>🎓 Mi guía</div><button style={ghostButtonStyle} onClick={() => setRehacer(true)}>Responder de nuevo</button></div>
    {guia?.ocultas?.length > 0 && <div style={{ ...cardStyle, padding: 14, marginBottom: 16, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}><span style={{ flex: 1 }}>Ocultaste la ayuda en {guia.ocultas.length === 1 ? "1 pantalla" : `${guia.ocultas.length} pantallas`}.</span><button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => cambiarAyuda(null, false)}>Volver a mostrarla</button></div>}
    {!lados.length && <p>Tu usuario todavía no tiene tareas asignadas. Pedíselo al gerente.</p>}
    {proxima && <section style={{ ...cardStyle, borderColor: C.accent, marginBottom: 16 }}>
      <div style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 13 }}>Lo próximo para practicar</div><h2 style={{ fontSize: 21, margin: "4px 0 10px" }}>{proxima.siguiente.titulo}</h2>
      <Pasos t={proxima.siguiente} /><div style={{ marginTop: 16 }}><Botonera onClick={() => setTab(proxima.siguiente.tab)}>Ir a hacerlo</Botonera></div></section>}
    {faltan.length > 0 && <section style={{ ...cardStyle, borderColor: C.warn, marginBottom: 16 }}><b>📋 Órdenes para completar ({faltan.length})</b>
      {faltan.slice(0, 8).map(({ r, falta }) => <div key={r.id} style={{ borderTop: `1px solid ${C.border}`, padding: "8px 0", marginTop: 8 }}><b>{r.nro_orden}</b> · {r.cliente_nombre} · {r.modelo || "sin modelo"}<div style={{ color: C.warn, fontSize: 13 }}>Falta: {falta.join(", ")}</div></div>)}
      <button style={{ ...ghostButtonStyle, color: C.text, marginTop: 8 }} onClick={() => setTab("reps")}>Completarlas en Reparaciones</button></section>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>{datos.map(d => <section key={d.lado} style={cardStyle}>
      <b style={{ fontSize: 16 }}>{LADO[d.lado]}: {NIVELES[d.nivel][0]}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{NIVELES[d.nivel][1]}</div>
      {d.listo && <div style={{ background: C.surface2, borderRadius: 10, padding: 12, margin: "12px 0" }}>Ya hiciste cada tarea {d.meta} veces o más. ¿Pasamos al nivel siguiente?<div style={{ marginTop: 10 }}><Botonera onClick={() => cambiarNivel({ [d.lado]: d.nivel + 1 })}>Pasar a {NIVELES[d.nivel + 1][0]}</Botonera></div></div>}
      <div style={{ margin: "12px 0" }}>{d.lista.map(t => <div key={t.id} style={{ marginBottom: 10 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>{t.hechas >= d.meta ? "✅ " : ""}{t.titulo}</span><span style={{ color: "var(--c-sub,#a3a9bf)" }}>{t.hechas} de {d.meta}</span></div><div style={{ height: 5, background: C.surface2, borderRadius: 3, marginTop: 4 }}><div style={{ height: 5, borderRadius: 3, background: C.accent, width: `${t.hechas / d.meta * 100}%` }} /></div></div>)}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{d.nivel > 1 && <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => cambiarNivel({ [d.lado]: d.nivel - 1 })}>Quiero más ayuda</button>}{d.nivel < 3 && !d.listo && <button style={ghostButtonStyle} onClick={() => cambiarNivel({ [d.lado]: d.nivel + 1 })}>Quiero menos ayuda</button>}</div>
    </section>)}</div>
  </div>
}
