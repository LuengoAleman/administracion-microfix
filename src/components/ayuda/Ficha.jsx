import { useState } from "react"
import { CLASES, destino, PUESTOS, SECCIONES } from "../../logic/pepe.js"
import { meSirvio } from "../../services/ayudaService.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
// Una respuesta de Pepe: qué hacer y el botón que lleva a la pantalla
export function Ficha({ e, perfil, ir, reload, abierta: inicial, corta }) {
  const [abierta, setAbierta] = useState(!!inicial), d = destino(e, perfil), mio = e.c?.sirvio.includes(perfil.user_id)
  return <article style={{ border: `1px solid ${abierta ? C.accent : C.border}`, borderRadius: 11, marginBottom: 8, background: C.surface }}>
    <button aria-expanded={abierta} onClick={() => setAbierta(!abierta)} style={{ display: "flex", gap: 9, width: "100%", textAlign: "left", background: "none", border: "none", color: C.text, padding: corta ? "10px 12px" : 14, cursor: "pointer", fontFamily: "inherit", fontSize: 14 }}><span aria-hidden>{CLASES[e.clase][0]}</span><b style={{ flex: 1 }}>{e.titulo}</b>{!corta && <span style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", flexShrink: 0 }}>{SECCIONES[e.tab] || PUESTOS[e.puesto]}</span>}<span aria-hidden style={{ color: C.accent }}>{abierta ? "−" : "+"}</span></button>
    {abierta && <div style={{ padding: corta ? "0 12px 12px" : "0 14px 14px", lineHeight: 1.6, fontSize: 14 }}>
      {d.tab && <button style={{ ...primaryButtonStyle, marginBottom: 10 }} onClick={() => ir(d.tab, d.foco)}>Llevame a {e.foco === "proveedores" ? "Proveedores" : SECCIONES[d.tab]}</button>}
      {d.dice && <p style={{ margin: "0 0 8px", color: C.warn }}>{d.dice}</p>}
      {e.c && e.detalle && <p style={{ margin: "0 0 8px", color: "var(--c-sub,#a3a9bf)", whiteSpace: "pre-wrap" }}>{e.detalle}</p>}{e.texto && <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{e.texto}</p>}
      {e.pasos && !d.dice && <ol style={{ margin: 0, paddingLeft: 20 }}>{e.pasos.map(p => <li key={p}>{p}</li>)}</ol>}{e.ojo && <p style={{ margin: "8px 0 0", color: C.warn }}>⚠️ <b>Error común:</b> {e.ojo}</p>}
      {e.c && <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 10 }}>Lo aportó {e.c.autor_nombre}{e.c.autor !== perfil.user_id ? <button aria-pressed={mio} onClick={async () => { await meSirvio(e.id); reload() }} style={{ ...ghostButtonStyle, padding: "4px 10px", fontSize: 12, ...(mio ? { color: C.accent, borderColor: C.accent } : {}) }}>👍 Me sirvió{e.votos > 0 && ` (${e.votos})`}</button> : e.votos > 0 && <span>👍 {e.votos}</span>}</div>}
    </div>}
  </article>
}
