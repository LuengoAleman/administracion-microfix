import { useMemo, useState } from "react"
import { borrarPrecio, guardarPrecio, subirPrecios } from "../../services/preciosService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { BotonCerrar } from "../common/BotonCerrar.jsx"
import { MontoInput } from "../common/MontoInput.jsx"
import { BuscadorModelo } from "./BuscadorModelo.jsx"

const TIPOS = ["Cambio de pantalla", "Batería", "Conector de carga", "Cámara"]
const limpio = t => t.toLowerCase().replace(/[^a-z0-9+]/g, "")
function Fila({ p, guardar, borrar }) {
  const [f, setF] = useState({ precio: Number(p.precio), precio_mejor: Number(p.precio_mejor) || 0 })
  const cambio = f.precio !== Number(p.precio) || f.precio_mejor !== (Number(p.precio_mejor) || 0)
  return <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${C.border}`, padding: "8px 0", opacity: p.visible ? 1 : .5 }}>
    <b style={{ flex: 1, minWidth: 150 }}>{p.marca} {p.modelo}</b>
    <MontoInput aria-label={`Precio de ${p.modelo}`} value={f.precio} onChange={v => setF(x => ({ ...x, precio: v }))} style={{ width: 110 }} />
    {p.tipo === "Cambio de pantalla" && <MontoInput aria-label={`Calidad superior de ${p.modelo}`} value={f.precio_mejor} onChange={v => setF(x => ({ ...x, precio_mejor: v }))} style={{ width: 110 }} />}
    {cambio && <button style={primaryButtonStyle} onClick={() => guardar({ id: p.id, precio: Number(f.precio), precio_mejor: Number(f.precio_mejor) || null })}>Guardar</button>}
    <button style={{ ...ghostButtonStyle, padding: "8px 10px" }} title={p.visible ? "Dejar de mostrarlo a los clientes" : "Mostrarlo a los clientes"} onClick={() => guardar({ id: p.id, visible: !p.visible })}>{p.visible ? "👁️ Se ve" : "🙈 Oculto"}</button>
    <button aria-label={`Borrar ${p.modelo}`} style={{ ...dangerButtonStyle, padding: "8px 10px" }} onClick={() => borrar(p)}>✕</button>
  </div>
}

export function ListaPrecios({ precios, setPrecios, reload, uid, toast }) {
  const [tipo, setTipo] = useState(TIPOS[0])
  const [marca, setMarca] = useState("")
  const [busca, setBusca] = useState("")
  const [nuevo, setNuevo] = useState(null)
  const [pct, setPct] = useState("")
  const marcas = useMemo(() => [...new Set(precios.map(p => p.marca))].sort(), [precios])
  const lista = precios.filter(p => p.tipo === tipo && (!marca || p.marca === marca) && limpio(`${p.marca}${p.modelo}`).includes(limpio(busca))).sort((a, b) => `${a.marca} ${a.modelo}`.localeCompare(`${b.marca} ${b.modelo}`, "es", { numeric: true }))
  const valido = d => { if (d.precio !== undefined && !(d.precio > 0)) return "Revisá el precio"; if (d.precio_mejor && d.precio_mejor <= d.precio) return "La calidad superior tiene que valer más que la compatible" }
  async function guardar(d) {
    const mal = valido(d); if (mal) return toast(mal, "err")
    const { data, error } = await guardarPrecio(d)
    if (error) return toast(error.code === "23505" ? "Ese modelo ya está en la lista" : textoError(error), "err")
    setPrecios(l => d.id ? l.map(x => x.id === d.id ? data : x) : [...l, data]); toast("Precio guardado"); return data
  }
  async function borrar(p) { if (!confirm(`¿Quitar ${p.modelo} de la lista?`)) return; const { error } = await borrarPrecio(p.id); if (error) return toast(textoError(error), "err"); setPrecios(l => l.filter(x => x.id !== p.id)) }
  async function subir() {
    const n = Number(String(pct).replace(",", ".")); if (!n) return toast("Poné el porcentaje", "err")
    if (!confirm(`¿${n > 0 ? "Subir" : "Bajar"} ${Math.abs(n)}% ${tipo.toLowerCase()} ${marca ? `de ${marca}` : "de todas las marcas"}?`)) return
    const { data, error } = await subirPrecios(n, tipo, marca); if (error) return toast(textoError(error), "err")
    await reload(); setPct(""); toast(`${data} precios actualizados`)
  }
  return <div style={{ ...cardStyle, marginBottom: 20 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><b style={{ flex: 1 }}>Lista de precios por modelo</b><button style={ghostButtonStyle} onClick={() => setNuevo({ marca: "", modelo: "", precio: 0, precio_mejor: 0 })}>+ Modelo</button></div>
    <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Es lo que ve el cliente al sacar turno, con repuesto y colocación. Si un modelo no está, le dice que le pasan el valor antes de confirmar.</p>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{TIPOS.map(t => <button key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)} style={{ ...ghostButtonStyle, ...(tipo === t ? { borderColor: C.accent, color: C.accent } : {}) }}>{t}</button>)}</div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
      <input aria-label="Buscar precio" value={busca} onChange={e => setBusca(e.target.value)} placeholder="🔍 Modelo" style={{ ...inputStyle, width: 170 }} />
      <select aria-label="Marca de la lista" value={marca} onChange={e => setMarca(e.target.value)} style={{ ...inputStyle, width: 160 }}><option value="">Todas las marcas</option>{marcas.map(m => <option key={m}>{m}</option>)}</select>
      <span style={{ display: "flex", gap: 6, alignItems: "center", marginLeft: "auto" }}><input aria-label="Porcentaje de aumento" type="number" value={pct} onChange={e => setPct(e.target.value)} placeholder="Ej: 5" style={{ ...inputStyle, width: 80 }} />%<button style={ghostButtonStyle} onClick={subir}>Aumentar todos</button></span>
    </div>
    {nuevo && <div style={{ border: `1px solid ${C.accent}`, borderRadius: 10, padding: 12, marginBottom: 12 }}><BotonCerrar onClick={() => setNuevo(null)} /><b>{tipo}: modelo nuevo</b><div style={{ clear: "both" }} />
      <BuscadorModelo marca={nuevo.marca} modelo={nuevo.modelo} onElegir={m => setNuevo(n => ({ ...n, marca: m.marca, modelo: m.modelo }))} />
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}><MontoInput aria-label="Precio nuevo" placeholder="Precio $" value={nuevo.precio} onChange={v => setNuevo(n => ({ ...n, precio: v }))} style={{ width: 130 }} />{tipo === TIPOS[0] && <MontoInput aria-label="Calidad superior nueva" placeholder="Superior $" value={nuevo.precio_mejor} onChange={v => setNuevo(n => ({ ...n, precio_mejor: v }))} style={{ width: 130 }} />}
        <button style={primaryButtonStyle} disabled={!nuevo.modelo || !nuevo.precio} onClick={async () => { if (await guardar({ user_id: uid, tipo, marca: nuevo.marca, modelo: nuevo.modelo, precio: Number(nuevo.precio), precio_mejor: Number(nuevo.precio_mejor) || null })) setNuevo(null) }}>Agregar</button></div></div>}
    <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginBottom: 6 }}>{lista.length} modelos{tipo === TIPOS[0] && " · primer precio: compatible · segundo: calidad superior"}</div>
    <div style={{ maxHeight: 460, overflowY: "auto" }}>{lista.map(p => <Fila key={p.id + p.precio + p.precio_mejor} p={p} guardar={guardar} borrar={borrar} />)}{!lista.length && <p style={{ color: "var(--c-sub,#a3a9bf)" }}>No hay precios cargados acá.</p>}</div>
  </div>
}
