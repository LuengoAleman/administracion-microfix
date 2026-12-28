import { useState } from "react"
import { CATS_STOCK } from "../../config/catalogs.js"
import { linkSeguro } from "../../logic/empresa.js"
import { linkRepuesto, plantillaBusqueda, telefonoLimpio } from "../../logic/proveedores.js"
import { borrarProveedor, guardarProveedor } from "../../services/proveedoresService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { BotonCerrar } from "../common/BotonCerrar.jsx"
import { FieldGroup } from "../common/FieldGroup.jsx"
const VACIO = { nombre: "", telefono: "", web: "", buscar: "", direccion: "", categorias: [], notas: "", activo: true }
// Los carga el gerente; quien compra los usa desde cada repuesto
export function Proveedores({ proveedores, setProveedores, toast, onCerrar }) {
  const [f, setF] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const poner = c => setF(x => ({ ...x, ...c }))
  const plantilla = f ? plantillaBusqueda(f.buscar) : {}
  async function guardar() {
    const tel = telefonoLimpio(f.telefono)
    if (f.nombre.trim().length < 2) return toast("Falta el nombre", "err")
    if (f.telefono?.trim() && tel.length !== 10) return toast("El WhatsApp va con código de área, sin 0 ni 15", "err")
    if (f.web?.trim() && !linkSeguro(f.web)) return toast("La página tiene que empezar con https://", "err")
    if (plantilla.error) return toast(plantilla.error, "err")
    if (!tel && !f.web?.trim() && !plantilla.buscar) return toast("Cargá al menos el WhatsApp o la página", "err")
    setOcupado(true)
    const { data, error } = await guardarProveedor({ ...(f.id ? { id: f.id } : {}), nombre: f.nombre.trim(), telefono: tel || null, web: linkSeguro(f.web) || null, buscar: plantilla.buscar || null, categorias: f.categorias, direccion: f.direccion?.trim() || null, notas: f.notas?.trim() || null, activo: f.activo })
    setOcupado(false)
    if (error) return toast(error.code === "23505" ? "Ya hay un proveedor con ese nombre" : textoError(error), "err")
    setProveedores(l => [...l.filter(p => p.id !== data.id), data].sort((a, b) => a.nombre.localeCompare(b.nombre))); setF(null); toast("Proveedor guardado")
  }
  async function borrar() { if (!confirm(`¿Quitar a ${f.nombre}? Las compras ya hechas no cambian.`)) return; const { error } = await borrarProveedor(f.id); if (error) return toast(textoError(error), "err"); setProveedores(l => l.filter(p => p.id !== f.id)); setF(null) }
  return <section aria-label="Proveedores" style={{ ...cardStyle, marginBottom: 16, borderColor: C.accent }}>
    <BotonCerrar onClick={onCerrar} /><b style={{ fontSize: 16 }}>🏪 Proveedores</b><div style={{ clear: "both" }} />
    {!f && <>{proveedores.map(p => <button key={p.id} onClick={() => setF({ ...VACIO, ...p })} style={{ display: "flex", gap: 10, width: "100%", textAlign: "left", background: "none", border: "none", borderTop: `1px solid ${C.border}`, color: C.text, padding: "11px 0", cursor: "pointer", fontFamily: "inherit", fontSize: 14, flexWrap: "wrap", opacity: p.activo ? 1 : .55 }}><b style={{ flex: 1, minWidth: 140 }}>{p.nombre}{!p.activo && " (pausado)"}</b><span style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 13 }}>{[p.telefono && "WhatsApp", (p.web || p.buscar) && "Web", p.categorias.join(", ") || "Todo"].filter(Boolean).join(" · ")}</span></button>)}
      {!proveedores.length && <p style={{ color: "var(--c-sub,#a3a9bf)" }}>Cargá a quién le comprás. Después, en cada repuesto, vas a tener su WhatsApp con la consulta escrita y su página.</p>}
      <button style={{ ...primaryButtonStyle, marginTop: 10 }} onClick={() => setF(VACIO)}>+ Proveedor</button></>}
    {f && <div data-campos>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
        <FieldGroup label="Nombre"><input aria-label="Nombre del proveedor" autoFocus maxLength={60} value={f.nombre} onChange={e => poner({ nombre: e.target.value })} style={inputStyle} /></FieldGroup>
        <FieldGroup label="WhatsApp"><input aria-label="WhatsApp del proveedor" type="tel" value={f.telefono || ""} onChange={e => poner({ telefono: e.target.value })} placeholder="11 2345 6789" style={inputStyle} /></FieldGroup>
        <FieldGroup label="Página"><input aria-label="Página del proveedor" type="url" value={f.web || ""} onChange={e => poner({ web: e.target.value })} placeholder="https://" style={inputStyle} /></FieldGroup></div>
      <div style={{ marginTop: 12 }}><FieldGroup label="Que abra con el repuesto ya buscado (opcional)"><input aria-label="Búsqueda del proveedor" value={f.buscar || ""} onChange={e => poner({ buscar: e.target.value })} placeholder="Buscá «iphone 12» en su página y pegá acá la dirección que queda arriba" style={inputStyle} /></FieldGroup>
        {f.buscar && <div style={{ fontSize: 13, marginTop: 5, color: plantilla.error ? C.warn : C.accent }}>{plantilla.error || <>✓ Lista. <a href={linkRepuesto(plantilla, "modulo samsung a54")} target="_blank" rel="noreferrer" style={{ color: C.accent }}>Probala con «modulo samsung a54»</a></>}</div>}</div>
      <div style={{ margin: "12px 0" }}><div style={{ fontSize: 13, marginBottom: 6 }}>¿Qué le comprás? Si no marcás nada, aparece en todos.</div><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{CATS_STOCK.map(c => { const si = f.categorias.includes(c); return <button key={c} type="button" aria-pressed={si} onClick={() => poner({ categorias: si ? f.categorias.filter(x => x !== c) : [...f.categorias, c] })} style={{ ...ghostButtonStyle, padding: "8px 12px", color: si ? C.accent : C.text, borderColor: si ? C.accent : C.border }}>{si && "✓ "}{c}</button> })}</div></div>
      <FieldGroup label="Dirección, para mandar al mensajero (opcional)"><input aria-label="Dirección del local" maxLength={200} value={f.direccion || ""} onChange={e => poner({ direccion: e.target.value })} style={{ ...inputStyle, marginBottom: 10 }} /></FieldGroup>
      <FieldGroup label="Notas"><input aria-label="Notas del proveedor" maxLength={300} value={f.notas || ""} onChange={e => poner({ notas: e.target.value })} placeholder="Envía en el día, pedir por Marcos..." style={inputStyle} /></FieldGroup>
      <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0" }}><input type="checkbox" checked={f.activo} onChange={e => poner({ activo: e.target.checked })} /> Mostrarlo al comprar</label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button data-principal style={primaryButtonStyle} disabled={ocupado} onClick={guardar}>Guardar</button><button style={ghostButtonStyle} onClick={() => setF(null)}>Volver a la lista</button>{f.id && <button style={dangerButtonStyle} onClick={borrar}>Quitar</button>}</div></div>}
  </section>
}
