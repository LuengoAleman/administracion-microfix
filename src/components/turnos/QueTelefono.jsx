import { useEffect, useState } from "react"
import { SIN_MODELO } from "../../logic/compras.js"
import { CARA } from "../../logic/marcas.js"
import { comoVerModelo, leerTelefono, MARCAS_GUIA, modelosPorCodigo, SIN_MENU } from "../../logic/miTelefono.js"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"
import { achicar } from "../../utils/imagen.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
import { BuscadorModelo, cargarModelos } from "../equipo/BuscadorModelo.jsx"

const opcion = si => ({ ...ghostButtonStyle, padding: 12, fontSize: 15, color: C.text, ...(si ? { borderColor: C.accent, background: C.surface2, fontWeight: 800 } : {}) })
const suave = "var(--c-sub,#a3a9bf)"

function FotoLado({ cara, blob, onFoto }) {
  const [error, setError] = useState(false)
  const [url, setUrl] = useState("")
  useEffect(() => { if (!blob) return setUrl(""); const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u) }, [blob])
  return <label style={{ ...ghostButtonStyle, flex: 1, minWidth: 0, minHeight: 130, padding: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, cursor: "pointer", borderStyle: blob ? "solid" : "dashed", borderColor: blob ? C.accent : C.border, color: C.text, textAlign: "center" }}>
    <input type="file" accept="image/*" aria-label={`Foto de ${CARA[cara].toLowerCase()}`} style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} onChange={async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { onFoto(await achicar(f)); setError(false) } catch { setError(true) } }} />
    {url ? <img src={url} alt={CARA[cara]} style={{ maxWidth: "100%", height: 110, objectFit: "contain", borderRadius: 6 }} /> : <span style={{ fontSize: 26 }}>📷</span>}
    <b>{CARA[cara]}</b><span style={{ fontSize: 12, color: error ? "#ff8fa3" : suave }}>{error ? "No se pudo leer. Probá con otra." : blob ? "Cambiar" : cara === "frente" ? "La pantalla" : "Sin funda"}</span>
  </label>
}

// El cliente dice si es el teléfono que tiene en la mano, y según eso se lo ayuda a encontrar el modelo
export function QueTelefono({ f, poner, fotos, setFotos, enUso }) {
  const [leido, setLeido] = useState(null)
  const [hallados, setHallados] = useState([])
  const [guia, setGuia] = useState("")
  async function esEste() {
    poner({ actual: true, ...(f.modelo === SIN_MODELO ? { marca: "", modelo: "" } : {}) }); setFotos({})
    const t = await leerTelefono(), r = modelosPorCodigo(await cargarModelos(), t.codigo)
    setLeido(t); setHallados(r); setGuia(g => g || r[0]?.marca || t.marca)
  }
  const marca = f.modelo && f.modelo !== SIN_MODELO && f.marca || guia
  const otraMarca = marca && !MARCAS_GUIA.includes(marca) ? "Otra" : marca
  const noSabe = f.modelo === SIN_MODELO
  return <div>
    {enUso ? <div role="group" aria-label="¿Cuál vas a reparar?" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, margin: "10px 0 14px" }}>
      <button type="button" aria-pressed={f.actual === true} onClick={esEste} style={opcion(f.actual === true)}>📱 El que uso ahora</button>
      <button type="button" aria-pressed={f.actual === false} onClick={() => { poner({ actual: false }); setHallados([]) }} style={opcion(f.actual === false)}>📦 Otro teléfono</button>
    </div> : <div style={{ height: 10 }} />}
    {f.actual !== null && <>
      {f.actual && hallados.length > 0 && !f.modelo && <div style={{ background: C.surface2, borderRadius: 10, padding: 12, marginBottom: 12 }}><b>{hallados.length === 1 ? "Parece que es este:" : "Puede ser uno de estos:"}</b>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>{hallados.map(m => <button key={m.modelo} type="button" style={{ ...opcion(false), borderColor: C.accent }} onClick={() => poner({ marca: m.marca, modelo: m.modelo })}>{m.marca} {m.modelo}</button>)}</div></div>}
      {f.actual && leido?.codigo && !hallados.length && !f.modelo && <p style={{ fontSize: 14 }}>Tu teléfono dice que es: <b>{leido.codigo}</b>. Escribilo acá abajo.</p>}
      {f.actual === false && <div style={{ marginBottom: 14 }}><div style={{ fontSize: 14, marginBottom: 8 }}>Mandanos dos fotos, así confirmamos el modelo {noSabe ? <b>(la de dorso es necesaria)</b> : "(opcional)"}</div>
        <div style={{ display: "flex", gap: 10 }}>{Object.keys(CARA).map(c => <FotoLado key={c} cara={c} blob={fotos[c]} onFoto={b => setFotos(x => ({ ...x, [c]: b }))} />)}</div></div>}
      {!noSabe && <BuscadorModelo marca={f.marca} modelo={f.modelo} onElegir={m => poner({ marca: m.marca, modelo: m.modelo })} />}
      {f.actual === false && <label style={{ display: "flex", gap: 10, margin: "12px 0", cursor: "pointer" }}><input type="checkbox" checked={noSabe} onChange={e => poner({ marca: "", modelo: e.target.checked ? SIN_MODELO : "" })} /> No sé el modelo: que lo miren en las fotos</label>}
      {!noSabe && <details open={!f.modelo && !hallados.length} key={`${f.actual}${!!f.modelo}${hallados.length}`} style={{ margin: "12px 0", border: `1px solid ${C.border}`, borderRadius: 10, padding: 12 }}><summary style={{ cursor: "pointer", fontWeight: 700 }}>{f.modelo ? "¿No estás seguro? Así se confirma el modelo" : "¿Cómo veo qué modelo es?"}</summary>
        {!enUso ? <ul style={{ margin: "10px 0 0", paddingLeft: 20, lineHeight: 1.7 }}>{SIN_MENU.map(x => <li key={x}>{x}</li>)}</ul> : <><div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>{MARCAS_GUIA.map(m => <button key={m} type="button" aria-pressed={otraMarca === m} onClick={() => { setGuia(m); if (f.modelo) poner({ marca: "", modelo: "" }) }} style={{ ...opcion(otraMarca === m), padding: "7px 11px", fontSize: 13 }}>{m === "Apple" ? "iPhone" : m}</button>)}</div>
        {marca && <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>{comoVerModelo(marca).map(p => <li key={p}>{p}</li>)}</ol>}</>}
      </details>}
      {f.actual && <FieldGroup label="Otro contacto mientras lo reparamos (opcional)"><input aria-label="Otro contacto" value={f.contacto} maxLength={60} onChange={e => poner({ contacto: e.target.value })} style={{ ...inputStyle, fontSize: 16, padding: 13 }} placeholder="Si nos dejás el teléfono, ¿a quién escribimos?" /></FieldGroup>}
    </>}
  </div>
}
