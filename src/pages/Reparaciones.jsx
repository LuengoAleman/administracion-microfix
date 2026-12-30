import { entregaDe, mapa } from "../logic/envios.js"
import { BotonCerrar } from "../components/common/BotonCerrar.jsx"
import { useState } from "react"
import { BuscadorModelo } from "../components/equipo/BuscadorModelo.jsx"
import { textoPrueba } from "../logic/recepcion.js"
import { AccesoOrden } from "../components/equipo/Acceso.jsx"
import { SelectorTipo } from "../components/equipo/OtroTipo.jsx"
import { AutoInput } from "../components/common/AutoInput.jsx"
import { DatoUrgente, MarcarUrgente, ROJO, Urgente } from "../components/urgente/Urgente.jsx"
import { ordenUrgente, primeroUrgente } from "../logic/urgencia.js"
import { EstadoEquipo } from "../components/equipo/EstadoEquipo.jsx"
import { Empty } from "../components/common/Empty.jsx"
import { usa } from "../logic/versiones.js"
import { AvisoRepuesto } from "../components/common/AvisoRepuesto.jsx"
import { MontoInput } from "../components/common/MontoInput.jsx"
import { Cobrar } from "../components/caja/Cobrar.jsx"
import { puede } from "../logic/acceso.js"
import { saldoDe, sinPrecio } from "../logic/cierre.js"
import { CostoRepuesto } from "../components/orden/CostoRepuesto.jsx"
import { PonerPrecio } from "../components/orden/PonerPrecio.jsx"
import { Fotos } from "../components/equipo/Fotos.jsx"
import { OrdenServicio } from "../components/orden/OrdenServicio.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { ESTADO_COLOR, estadoTexto } from "../config/catalogs.js"
import { EMPTY_REPARACION, filterRepairs, nextOrderNumber, updateRepairForm } from "../logic/reparaciones.js"
import { AREA, AREAS } from "../config/areas.js"
import { falta, nombreCon } from "../logic/presencia.js"
import { VISTAS, vistaDe } from "../logic/vistas.js"
import { areaAlCambiarEstado, areaDe, areaPorTipo, elegirOperario, enTrabajo, estaActiva, estadosPara, textoCierre } from "../logic/areas.js"
import { NoSeGuardo } from "../components/common/NoSeGuardo.jsx"
import { ElegirTecnico } from "../components/common/ElegirTecnico.jsx"
import { compraAbierta } from "../logic/compras.js"
import { Ficha } from "./MisTareas.jsx"
import { consultarRepuesto } from "../logic/repuestos.js"
import { deleteReparacion } from "../services/reparacionesService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle, badgeStyle } from "../styles/theme.js"
import { fmtDate, fmtMoney, mailLink, today } from "../utils/formatters.js"
import { textoError } from "../utils/errores.js"

export function Reparaciones(props){
  const {guia,cancelarOrden,pagos,perfil,guardarCambios,reload,reps,setReps,clients,ops,stock,guardarOrden,setTab,cambiarEstado,cambiarArea,avisarCliente,cambiarTecnico,compras,clientNames,clientPhones,toast,uid,admin}=props
  const [interviene,setInterviene]=useState(null)
  const empty={...EMPTY_REPARACION,fecha:today()}
  const [form,setForm]=useState(empty)
  const [editId,setEditId]=useState(null)
  const [show,setShow]=useState(false)
  const [vista,setVista]=useState("local")
  // La que se acaba de cambiar queda a la vista aunque ya no sea de esta lista
  const [movida,setMovida]=useState(null)
  const cambiar=async(r,e)=>{const d=await cambiarEstado(r,e);if(d)setMovida({id:r.id,estado:d.estado})}
  const [search,setSearch]=useState("")
  const [saving,setSaving]=useState(false)
  const [fallo,setFallo]=useState("")
  const [abierta,setAbierta]=useState(null)
  const [cobrando,setCobrando]=useState(null)
  const [urge,setUrge]=useState(null)
  // Tocar la orden la abre: si se está trabajando, la ficha completa; si no, el comprobante con las fotos
  const abrirOrden=r=>enTrabajo(r)&&(admin||(r.a_cotizar&&puede(perfil,"recepcion")))?setInterviene(interviene===r.id?null:r.id):setAbierta(abierta===r.id?null:r.id)
  const nextNro=()=>nextOrderNumber(reps)
  function openNew(){setFallo("");setForm({...empty,nro_orden:nextNro(),fecha:today()});setEditId(null);setShow(true)}
  function openEdit(r){setFallo("");setForm({...r});setEditId(r.id);setShow(true)}
  function f(k,v,area){
    setForm(current=>{
      const next=updateRepairForm(current,k,v,clients)
      // Al elegir el tipo se asigna solo el área, y con el área, la persona
      if(k==="tipo"&&enTrabajo(next))next.area=area||areaPorTipo(v)
      if(k==="estado")next.area=areaAlCambiarEstado(current,v)
      // Solo se propone técnico al cargar una orden nueva. En las demás lo elige una persona
      if(!editId&&(k==="area"||k==="tipo"))next.operario_id=elegirOperario(ops,reps,areaDe(next),current.operario_id)||""
      return next
    })
  }
  const repuesto=consultarRepuesto({...form,id:editId},stock,reps)
  async function save(){
    const faltan=[["cliente_nombre","el nombre del cliente"],["modelo","el modelo"],["tipo","el tipo de reparación"]].filter(([k])=>!String(form[k]||"").trim()).map(x=>x[1])
    if(faltan.length){setFallo(`Falta completar ${faltan.join(", ")}.`);return}
    setSaving(true);setFallo("")
    const{error,errorCompra,comprar}=await guardarOrden(form,editId||undefined)
    setSaving(false)
    if(error){setFallo(textoError(error));return}
    setShow(false)
    if(errorCompra)toast(`La orden se guardó, pero la compra no. ${textoError(errorCompra)}`,"err")
    else toast(comprar?"Orden guardada y repuesto enviado a Compras":editId?"Orden actualizada":"Orden ingresada")
  }
  async function del(id){
    if(!confirm("Eliminar esta orden?"))return
    const{error}=await deleteReparacion(id)
    if(error){toast(textoError(error),"err");return}
    setReps(rs=>rs.filter(r=>r.id!==id));toast("Eliminada","warn")
  }
  const enVista=VISTAS.find(v=>v.id===vista).es
  // Al buscar se mira en todas, también en las entregadas
  const filtered=filterRepairs(reps,"Todos",search).filter(r=>search.trim()||enVista(r)||r.id===movida?.id).sort(primeroUrgente(ordenUrgente))
  return(
    <div>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:18,flexWrap:"wrap"}}>
        <div style={{flex:1}}>
          <div style={{fontSize:20,fontWeight:800}}>🔧 Reparaciones</div>
          <div style={{fontSize:12,color:C.muted}}>{reps.length} órdenes · {reps.filter(estaActiva).length} activas</div>
        </div>
        <button style={ghostButtonStyle} onClick={openNew}>Carga completa</button>
        <button style={primaryButtonStyle} onClick={()=>setTab("ingreso")}>+ Ingresar equipo</button>
      </div>
      <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap"}}>
        <input value={search} aria-label="Buscar en todas las órdenes" onChange={e=>{setSearch(e.target.value);setMovida(null)}} placeholder="🔍 Buscar en todas" style={{...inputStyle,maxWidth:260}}/>
        {VISTAS.map(v=>(
          <button key={v.id} aria-pressed={vista===v.id&&!search.trim()} onClick={()=>{setVista(v.id);setSearch("");setMovida(null)}} style={{...ghostButtonStyle,padding:"9px 14px",...(vista===v.id&&!search.trim()?{borderColor:C.accent,color:C.accent,fontWeight:700}:{color:C.text})}}>{v.nombre} ({reps.filter(v.es).length})</button>
        ))}
      </div>
      {show&&(
        <div data-campos style={{...cardStyle,marginBottom:20,borderColor:C.accent}}>
          <BotonCerrar onClick={()=>setShow(false)}/>
          <div style={{fontWeight:700,fontSize:15,marginBottom:16}}>{editId?"Editar":"Nueva orden"} <span style={{color:C.accent}}>{form.nro_orden}</span></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <FieldGroup label="Cliente"><AutoInput autoFocus aria-label="Cliente" value={form.cliente_nombre} onChange={v=>f("cliente_nombre",v)} options={clientNames} placeholder="Nombre completo"/></FieldGroup>
            <FieldGroup label="Teléfono"><AutoInput value={form.cliente_tel} onChange={v=>f("cliente_tel",v)} options={clientPhones} placeholder="1123456789" type="tel"/></FieldGroup>
            <FieldGroup label="DNI"><input value={form.cliente_dni||""} onChange={e=>f("cliente_dni",e.target.value)} style={inputStyle} placeholder="30123456" inputMode="numeric"/></FieldGroup>
            <FieldGroup label="Email"><input value={form.cliente_email||""} onChange={e=>f("cliente_email",e.target.value)} style={inputStyle} placeholder="email@..."/></FieldGroup>
            <FieldGroup label="Fecha"><input type="date" value={form.fecha||""} onChange={e=>f("fecha",e.target.value)} style={inputStyle}/></FieldGroup>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <div style={{gridColumn:"1/-1"}}><FieldGroup label="Marca y modelo"><BuscadorModelo marca={form.marca} modelo={form.modelo} onElegir={m=>setForm(x=>({...x,marca:m.marca,modelo:m.modelo}))}/></FieldGroup></div>
            <FieldGroup label="Tipo"><SelectorTipo aria-label="Tipo de reparación" vacio="Elegí la reparación" value={form.tipo} onChange={(v,a)=>f("tipo",v,a)}/></FieldGroup>
            <FieldGroup label="Estado"><select value={form.estado} onChange={e=>f("estado",e.target.value)} style={inputStyle}>{(editId?estadosPara(reps.find(r=>r.id===editId)||form,perfil):["Ingresado"]).map(e=><option key={e} value={e}>{estadoTexto(e)}</option>)}</select></FieldGroup>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <FieldGroup label="Total a cobrar ($)"><MontoInput aria-label="Total a cobrar" value={form.precio_total} onChange={v=>f("precio_total",v)} style={{borderColor:C.accent,color:C.accent,fontWeight:700}}/></FieldGroup>
            <FieldGroup label="Mano de obra (automática)"><MontoInput aria-label="Mano de obra" value={form.precio_mo} onChange={v=>f("precio_mo",v)}/></FieldGroup>
            <CostoRepuesto tipo={form.tipo} marca={form.marca} modelo={form.modelo} costo={form.costo_pieza} proveedor={form.proveedor_pieza} calidad={form.calidad_pieza} valor={form.precio_total} onCambio={c=>Object.entries(c).forEach(([k,v])=>f(k,v))}/>
            <FieldGroup label="Área"><select value={AREA[form.area]?form.area:areaDe(form)} onChange={e=>f("area",e.target.value)} style={{...inputStyle,color:AREA[areaDe(form)].color,fontWeight:700}}>{AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></FieldGroup>
            <FieldGroup label="Operario"><select value={form.operario_id||""} onChange={e=>f("operario_id",e.target.value)} style={inputStyle}><option value="">Sin asignar</option>{ops.map(o=><option key={o.id} value={o.id} disabled={falta(o)}>{nombreCon(o)}</option>)}</select></FieldGroup>
          </div>
          <div style={{margin:"4px 0 14px"}}><EstadoEquipo key={editId||"nueva"} valor={form.estado_equipo} onCambio={v=>f("estado_equipo",v)}/></div>
          {editId&&<AccesoOrden key={"a"+editId} r={form} puedeVer={puede(perfil,"administrar")} puedeCargar={puede(perfil,"recepcion")||puede(perfil,"administrar")} toast={toast} onGuardado={rec=>setForm(x=>({...x,recepcion:rec}))}/>}
          {(textoPrueba(form.recepcion)||form.recepcion?.nota)&&<div style={{background:C.surface2,borderRadius:8,padding:10,fontSize:13,marginBottom:12,lineHeight:1.6}}>{textoPrueba(form.recepcion)&&<div><b>Prueba al recibirlo:</b> {textoPrueba(form.recepcion)}</div>}{form.recepcion?.nota&&<div><b>Recepción vio:</b> {form.recepcion.nota}</div>}</div>}
          <AvisoRepuesto oculto={!usa(perfil, "repuestos")} info={repuesto} form={form} onCambio={v=>f("sin_repuesto",v)}/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14}}>
            <FieldGroup label="Descripción del problema"><textarea value={form.descripcion||""} onChange={e=>f("descripcion",e.target.value)} style={{...inputStyle,minHeight:70,resize:"vertical"}} placeholder="Qué reporta el cliente..."/></FieldGroup>
            <FieldGroup label="Notas internas"><textarea value={form.notas||""} onChange={e=>f("notas",e.target.value)} style={{...inputStyle,minHeight:70,resize:"vertical"}} placeholder="Observaciones del técnico..."/></FieldGroup>
          </div>
          <div style={{marginBottom:12}}><NoSeGuardo motivo={fallo}/></div>
          <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
            <button style={ghostButtonStyle} onClick={()=>setShow(false)}>Cancelar</button>
            <button data-principal style={primaryButtonStyle} onClick={save} disabled={saving}>{saving?"Guardando...":"Guardar orden"}</button>
          </div>
        </div>
      )}
      {filtered.length===0&&<Empty icon="🔧" text="Sin órdenes que coincidan"/>}
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {filtered.map(r=>{
          const op=ops.find(o=>o.id===r.operario_id)
          const st=ESTADO_COLOR[r.estado]||{}
          return(
            <div key={r.id} style={{...cardStyle,borderLeft:`4px solid ${ordenUrgente(r)?ROJO:estaActiva(r)?AREA[areaDe(r)].color:C.border}`}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:12,flexWrap:"wrap"}}>
                <div style={{flex:1,minWidth:180}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap"}}>
                    <span style={{fontWeight:800,fontSize:14}}>{r.nro_orden}</span>
                    <span style={badgeStyle(st)}>{estadoTexto(r.estado)}</span>{ordenUrgente(r)&&<Urgente x={r}/>}{r.irreparable&&r.estado!=="Sin solución"&&<span style={badgeStyle(ESTADO_COLOR["Sin solución"])}>Irreparable</span>}{r.sin_reparacion&&<span title={r.motivo_cancelacion} style={badgeStyle(ESTADO_COLOR["Sin solución"])}>Sin reparación</span>}
                    {op&&<span style={{fontSize:11,color:C.accent3,background:"color-mix(in srgb, var(--c-accent3,#a58bff) 10%, transparent)",padding:"2px 8px",borderRadius:20}}>👤 {op.nombre}</span>}{op&&enTrabajo(r)&&falta(op)&&<span style={{fontSize:12,color:C.warn,fontWeight:700}}>⚠️ {op.motivo||"no está viniendo"}: elegí otro técnico</span>}
                  </div>
                  <div style={{fontWeight:700,fontSize:15}}><button type="button" aria-label={`Abrir la orden ${r.nro_orden}`} onClick={()=>abrirOrden(r)} style={{background:"none",border:"none",padding:"4px 0",color:C.text,font:"inherit",cursor:"pointer",textAlign:"left"}}>{r.cliente_nombre||"—"} ›</button>{r.gremio&&<span style={{color:C.warn,fontSize:12}}> · Gremio</span>}</div>
                  <div onClick={()=>abrirOrden(r)} style={{fontSize:12,color:C.muted,marginTop:2,cursor:"pointer"}}>{r.marca} {r.modelo} · {r.tipo}</div>
                  {ordenUrgente(r)&&<DatoUrgente x={r}/>}
                  {r.sin_reparacion&&<div style={{fontSize:12,color:"#ff8fa3",marginTop:4}}>Se lo llevó sin reparar: {r.motivo_cancelacion}</div>}
                  {r.a_cotizar&&<div style={{fontSize:13,color:C.warn,fontWeight:700,marginTop:4}}>💲 Diagnóstico listo: falta el presupuesto</div>}
                  {textoCierre(r)&&<div style={{fontSize:12,color:r.asistencia?C.warn:C.sub,marginTop:4}}>{r.asistencia?"🛠️":"✓"} {textoCierre(r)}</div>}
                  {r.descripcion&&<div style={{fontSize:12,color:C.muted,marginTop:4,fontStyle:"italic"}}>"{r.descripcion.slice(0,80)}{r.descripcion.length>80?"...":""}"</div>}
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  {sinPrecio(r)&&estaActiva(r)&&puede(perfil,"recepcion")?<PonerPrecio r={r} guardarCambios={guardarCambios}/>:<div style={{fontSize:22,fontWeight:800,color:C.accent}}>{fmtMoney(r.precio_total)}</div>}
                  <div style={{fontSize:11,color:C.muted}}>Rep: {fmtMoney(r.costo_pieza)} · MO: {fmtMoney(r.precio_mo)}</div>
                  <div style={{fontSize:11,color:C.muted,marginTop:2}}>{fmtDate(r.fecha)}{pagos[r.id]>0&&(saldoDe(r,pagos)>0?` · saldo ${fmtMoney(saldoDe(r,pagos))}`:" · pagado ✓")}</div>
                </div>
              </div>
              {movida?.id===r.id&&<div role="status" style={{marginTop:10,padding:"9px 12px",borderRadius:8,background:C.surface2,color:C.accent,fontWeight:700,fontSize:13}}>✓ Ahora está como «{estadoTexto(movida.estado)}». La encontrás en «{vistaDe(r).nombre}».</div>}
              {urge===r.id&&<MarcarUrgente orden={r} reps={reps} conRecargo={r.presupuesto_estado!=="Aceptado"} onCerrar={()=>setUrge(null)} onGuardar={async c=>{const cambios="recargo" in c?{...c,precio_total:Math.max(0,Number(r.precio_total||0)-Number(r.recargo||0)+c.recargo)}:c;if(await guardarCambios(r,cambios,c.urgente?"Marcada urgente: ya le avisamos al técnico":"Ya no es urgente")){setUrge(null);reload()}}}/>}
              {entregaDe(r)&&r.estado!=="Entregado"&&<div style={{fontSize:13,marginTop:8}}>🛵 <b>Entregar a domicilio:</b> <a href={mapa(entregaDe(r))} target="_blank" rel="noreferrer" style={{color:C.accent}}>{entregaDe(r)} ↗</a></div>}
              <div style={{display:"flex",gap:8,marginTop:12,paddingTop:10,borderTop:`1px solid ${C.border}`,flexWrap:"wrap"}}>
                <select aria-label={`Estado de ${r.nro_orden}`} value={r.estado} onChange={e=>cambiar(r,e.target.value)} style={{...inputStyle,maxWidth:180,padding:"6px 10px",fontSize:12}}>
                  {estadosPara(r,perfil).map(e=><option key={e} value={e}>{estadoTexto(e)}</option>)}
                </select>
                {enTrabajo(r)&&<button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px",color:ROJO,borderColor:ordenUrgente(r)?ROJO:C.border}} onClick={()=>setUrge(urge===r.id?null:r.id)}>🔥 {r.urgente?"Cambiar urgencia":"Urgente"}</button>}
                <button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>openEdit(r)}>✏️ Editar</button>
                <button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>setAbierta(abierta===r.id?null:r.id)}>🧾 Orden y fotos</button>
                {puede(perfil,"caja")&&saldoDe(r,pagos)>0&&<button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px",color:C.accent,borderColor:C.accent}} onClick={()=>setCobrando(cobrando===r.id?null:r.id)}>💵 Cobrar</button>}
                {estaActiva(r)&&<select aria-label="Área" value={areaDe(r)} onChange={e=>cambiarArea(r,e.target.value)} style={{...inputStyle,maxWidth:170,padding:"6px 10px",fontSize:12,color:AREA[areaDe(r)].color,fontWeight:700}}>{AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select>}
                {enTrabajo(r)&&puede(perfil,"recepcion")&&<ElegirTecnico aria-label={`Técnico de ${r.nro_orden}`} {...{ops,reps}} valor={r.operario_id} vacio="Sin técnico" onCambio={v=>cambiarTecnico(r,v)} style={{maxWidth:190,padding:"6px 10px",fontSize:12}}/>}
                {r.a_cotizar&&!admin&&puede(perfil,"recepcion")&&<button style={{...primaryButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>setInterviene(interviene===r.id?null:r.id)}>💲 Poner precio y enviar</button>}
                {enTrabajo(r)&&admin&&<button aria-expanded={interviene===r.id} style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px",color:C.accent,borderColor:C.accent}} onClick={()=>setInterviene(interviene===r.id?null:r.id)}>🛠️ {r.operario_id===perfil.operario_id?"Trabajar":"Intervenir"}</button>}
                {["Listo","Sin solución"].includes(r.estado)&&<button style={{...primaryButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>cambiar(r,"Listo para retirar")}>Listo para retirar</button>}
                {estaActiva(r)&&!enTrabajo(r)&&estadosPara(r,perfil).includes("Entregado")&&<button style={{...(["Listo","Sin solución"].includes(r.estado)?ghostButtonStyle:primaryButtonStyle),fontSize:12,padding:"6px 12px"}} onClick={()=>cambiar(r,"Entregado")}>✅ Entregar</button>}
                {r.estado==="Presupuestado"&&r.presupuesto_estado==="Enviado"&&<><button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px",color:C.accent}} onClick={()=>guardarCambios(r,{presupuesto_estado:"Aceptado",estado:"En reparación"},"Aceptado: a reparar")}>Aceptó</button><button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>confirm("¿El cliente no acepta el presupuesto?")&&guardarCambios(r,{presupuesto_estado:"Rechazado",area:"retiro",...(r.stock_descontado?{}:{stock_id:null})},"No aceptó: devolver")}>No aceptó</button></>}
                {r.cliente_tel&&<button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px",color:"#25d366",borderColor:"#25d366"}} onClick={()=>avisarCliente(r)}>{r.estado==="Listo para retirar"?"📲 Avisar que está listo":"📲 Pasar novedad"}</button>}
                {r.cliente_email&&<button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>window.open(mailLink(r.cliente_email,`${guia?.taller||"Microfix"} - ${r.nro_orden}`,`Hola ${r.cliente_nombre},\n\nOrden: ${r.nro_orden}\nDispositivo: ${r.marca} ${r.modelo}\nEstado actual: ${estadoTexto(r.estado)}\n\nEquipo ${guia?.taller||"Microfix"}`))}>📧 Mail</button>}
                {enTrabajo(r)&&<button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>cancelarOrden(r)}>🚪 Se lo lleva sin reparar</button>}
                {admin&&<button style={{...dangerButtonStyle,marginLeft:"auto"}} onClick={()=>del(r.id)}>Eliminar</button>}
              </div>
              {interviene===r.id&&enTrabajo(r)&&<div style={{marginTop:14}}><Ficha key={r.id+r.estado} {...props} cambiarEstado={async(...a)=>{const d=await cambiarEstado(...a);if(d)setMovida({id:d.id,estado:d.estado});return d}} r={r} compra={compras.find(c=>c.reparacion_id===r.id&&compraAbierta(c))} onCerrar={()=>setInterviene(null)}/></div>}
              {cobrando===r.id&&<Cobrar r={r} pagos={pagos} reload={reload} toast={toast} cambiarEstado={async(...a)=>{const d=await cambiarEstado(...a);if(d)setMovida({id:d.id,estado:d.estado});return d}} onCerrar={()=>setCobrando(null)}/>}
              {abierta===r.id&&<div style={{marginTop:14,display:"flex",flexDirection:"column",gap:14}}><OrdenServicio r={{...r,sena:pagos[r.id]||r.sena}} toast={toast} onCerrar={()=>setAbierta(null)}/><Fotos rep={r} momento={puede(perfil,"recepcion")&&r.estado==="Ingresado"?"ingreso":null} toast={toast}/></div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
