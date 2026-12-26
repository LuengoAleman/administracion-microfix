import { useState } from "react"
import { AutoInput } from "../components/common/AutoInput.jsx"
import { Empty } from "../components/common/Empty.jsx"
import { AvisoRepuesto } from "../components/common/AvisoRepuesto.jsx"
import { NumInput } from "../components/common/NumInput.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { ESTADOS, ESTADO_COLOR } from "../config/catalogs.js"
import { EMPTY_REPARACION, filterRepairs, nextOrderNumber, updateRepairForm } from "../logic/reparaciones.js"
import { AREA, AREAS } from "../config/areas.js"
import { areaAlCambiarEstado, areaDe, areaPorTipo, elegirOperario, estaActiva } from "../logic/areas.js"
import { buscarCliente } from "../logic/clientes.js"
import { consultarRepuesto } from "../logic/repuestos.js"
import { createCliente, saveCliente } from "../services/clientesService.js"
import { deleteCompra, saveCompra } from "../services/comprasService.js"
import { deleteReparacion, saveReparacion } from "../services/reparacionesService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle, badgeStyle } from "../styles/theme.js"
import { fmtDate, fmtMoney, mailLink, today } from "../utils/formatters.js"
import { textoError } from "../utils/errores.js"

export function Reparaciones({reps,setReps,clients,setClients,ops,stock,compras,setCompras,reload,cambiarEstado,cambiarArea,avisarCliente,clientNames,clientPhones,deviceModels,deviceBrands,repTypes,toast,uid,admin}){
  const empty={...EMPTY_REPARACION,fecha:today()}
  const [form,setForm]=useState(empty)
  const [editId,setEditId]=useState(null)
  const [show,setShow]=useState(false)
  const [filterE,setFE]=useState("Todos")
  const [search,setSearch]=useState("")
  const [saving,setSaving]=useState(false)
  const nextNro=()=>nextOrderNumber(reps)
  function openNew(){setForm({...empty,nro_orden:nextNro(),fecha:today()});setEditId(null);setShow(true)}
  function openEdit(r){setForm({...r});setEditId(r.id);setShow(true)}
  function f(k,v){
    setForm(current=>{
      const next=updateRepairForm(current,k,v,clients)
      // Al elegir el tipo se asigna solo el área, y con el área, la persona
      if(k==="tipo"&&estaActiva(next)&&next.estado!=="Listo")next.area=areaPorTipo(v)
      if(k==="estado")next.area=areaAlCambiarEstado(current,v)
      if(k==="tipo"||k==="area"||k==="estado")next.operario_id=elegirOperario(ops,reps,areaDe(next),current.operario_id)||""
      return next
    })
  }
  const repuesto=consultarRepuesto({...form,id:editId},stock,reps)
  const fallo=e=>{setSaving(false);toast(textoError(e),"err")}
  async function save(){
    if(!form.cliente_nombre||!form.modelo||!form.tipo){toast("Completá cliente, modelo y tipo","err");return}
    setSaving(true)
    const datos={nombre:form.cliente_nombre,telefono:form.cliente_tel,email:form.cliente_email,dni:form.cliente_dni||null}
    let cliente=buscarCliente(form,clients)
    if(!cliente){
      const{data,error}=await createCliente({user_id:uid,...datos})
      if(error)return fallo(error)
      cliente=data;setClients(cs=>[data,...cs])
    }else if((datos.dni&&!cliente.dni)||(datos.telefono&&!cliente.telefono)){
      const{data,error}=await saveCliente({dni:cliente.dni||datos.dni,telefono:cliente.telefono||datos.telefono},cliente.id)
      if(error)return fallo(error)
      setClients(cs=>cs.map(c=>c.id===data.id?data:c))
    }
    const activa=estaActiva(form)
    const stock_id=form.stock_descontado||!activa?form.stock_id||null:["hay","ultima"].includes(repuesto.estado)?repuesto.item.id:null
    const payload={
      user_id:uid,cliente_id:cliente.id,stock_id,area:areaDe(form),operario_id:form.operario_id||null,fecha:form.fecha||today(),
      ...Object.fromEntries(["nro_orden","cliente_nombre","cliente_tel","cliente_email","marca","modelo","tipo","descripcion","notas","estado"].map(k=>[k,form[k]||""])),
      cliente_dni:form.cliente_dni||cliente.dni||null,sin_repuesto:!!form.sin_repuesto,
      costo_pieza:Number(form.costo_pieza)||0,precio_mo:Number(form.precio_mo)||0,precio_total:Number(form.precio_total)||0,
    }
    const{data,error}=await saveReparacion(payload,editId||undefined)
    if(error)return fallo(error)
    setReps(rs=>editId?rs.map(r=>r.id===editId?data:r):[data,...rs])
    const errorCompra=activa&&!form.stock_descontado?await sincronizarCompra(data):null
    setSaving(false);setShow(false)
    if(errorCompra)toast(`La orden se guardó, pero la compra no. ${textoError(errorCompra)}`,"err")
    else toast(repuesto.estado==="comprar"&&activa&&!form.stock_descontado?"Orden guardada y repuesto enviado a Compras":editId?"Orden actualizada":"Orden ingresada")
    if(data.stock_descontado&&!form.stock_descontado)reload()
  }
  // Crea, corrige o quita el pedido de compra según lo que necesita la orden
  async function sincronizarCompra(rep){
    const previa=compras.find(c=>c.reparacion_id===rep.id&&c.estado!=="Recibido")
    if(repuesto.estado==="comprar"){
      const pedido={descripcion:repuesto.descripcion,categoria:repuesto.categoria,modelo:repuesto.modelo,stock_id:repuesto.item?.id||null}
      if(previa&&previa.estado!=="Pendiente")return null
      const{data,error}=await saveCompra(previa?pedido:{user_id:uid,reparacion_id:rep.id,...pedido},previa?.id)
      if(error)return error
      setCompras(cs=>previa?cs.map(c=>c.id===data.id?data:c):[...cs,data])
    }else if(previa?.estado==="Pendiente"){
      const{error}=await deleteCompra(previa.id)
      if(error)return error
      setCompras(cs=>cs.filter(c=>c.id!==previa.id))
    }
    if(repuesto.estado==="ultima"&&!compras.some(c=>c.stock_id===repuesto.item.id&&c.estado!=="Recibido")){
      const{data,error}=await saveCompra({user_id:uid,stock_id:repuesto.item.id,descripcion:`Reponer: ${repuesto.item.nombre}`,categoria:repuesto.categoria,modelo:repuesto.modelo})
      if(error)return error
      setCompras(cs=>[...cs,data])
    }
    return null
  }
  async function del(id){
    if(!confirm("Eliminar esta orden?"))return
    const{error}=await deleteReparacion(id)
    if(error){toast(textoError(error),"err");return}
    setReps(rs=>rs.filter(r=>r.id!==id));toast("Eliminada","warn")
  }
  const filtered=filterRepairs(reps,filterE,search)
  return(
    <div>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:18,flexWrap:"wrap"}}>
        <div style={{flex:1}}>
          <div style={{fontSize:20,fontWeight:800}}>🔧 Reparaciones</div>
          <div style={{fontSize:12,color:C.muted}}>{reps.length} órdenes · {reps.filter(r=>r.estado!=="Entregado"&&r.estado!=="Sin solución").length} activas</div>
        </div>
        <button style={primaryButtonStyle} onClick={openNew}>+ Nueva orden</button>
      </div>
      <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap"}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Buscar..." style={{...inputStyle,maxWidth:260}}/>
        {["Todos",...ESTADOS].map(e=>(
          <button key={e} onClick={()=>setFE(e)} style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px",...(filterE===e?{borderColor:C.accent,color:C.accent}:{})}}>{e}</button>
        ))}
      </div>
      {show&&(
        <div style={{...cardStyle,marginBottom:20,borderColor:C.accent}}>
          <div style={{fontWeight:700,fontSize:15,marginBottom:16}}>{editId?"Editar":"Nueva orden"} <span style={{color:C.accent}}>{form.nro_orden}</span></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <FieldGroup label="Cliente"><AutoInput value={form.cliente_nombre} onChange={v=>f("cliente_nombre",v)} options={clientNames} placeholder="Nombre completo"/></FieldGroup>
            <FieldGroup label="Teléfono"><AutoInput value={form.cliente_tel} onChange={v=>f("cliente_tel",v)} options={clientPhones} placeholder="1123456789" type="tel"/></FieldGroup>
            <FieldGroup label="DNI"><input value={form.cliente_dni||""} onChange={e=>f("cliente_dni",e.target.value)} style={inputStyle} placeholder="30123456" inputMode="numeric"/></FieldGroup>
            <FieldGroup label="Email"><input value={form.cliente_email||""} onChange={e=>f("cliente_email",e.target.value)} style={inputStyle} placeholder="email@..."/></FieldGroup>
            <FieldGroup label="Fecha"><input type="date" value={form.fecha||""} onChange={e=>f("fecha",e.target.value)} style={inputStyle}/></FieldGroup>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <FieldGroup label="Marca"><AutoInput value={form.marca} onChange={v=>f("marca",v)} options={deviceBrands} placeholder="ej. Samsung"/></FieldGroup>
            <FieldGroup label="Modelo"><AutoInput value={form.modelo} onChange={v=>f("modelo",v)} options={deviceModels} placeholder="ej. Galaxy A54"/></FieldGroup>
            <FieldGroup label="Tipo"><AutoInput value={form.tipo} onChange={v=>f("tipo",v)} options={repTypes} placeholder="Tipo de reparación"/></FieldGroup>
            <FieldGroup label="Estado"><select value={form.estado} onChange={e=>f("estado",e.target.value)} style={inputStyle}>{ESTADOS.map(e=><option key={e}>{e}</option>)}</select></FieldGroup>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <FieldGroup label="Costo repuesto ($)"><NumInput value={form.costo_pieza} onChange={v=>f("costo_pieza",v)}/></FieldGroup>
            <FieldGroup label="Mano de obra ($)"><NumInput value={form.precio_mo} onChange={v=>f("precio_mo",v)}/></FieldGroup>
            <FieldGroup label="Total a cobrar ($)"><NumInput value={form.precio_total} onChange={v=>f("precio_total",v)} style={{borderColor:C.accent,color:C.accent,fontWeight:700}}/></FieldGroup>
            <FieldGroup label="Área"><select value={AREA[form.area]?form.area:areaDe(form)} onChange={e=>f("area",e.target.value)} style={{...inputStyle,color:AREA[areaDe(form)].color,fontWeight:700}}>{AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></FieldGroup>
            <FieldGroup label="Operario"><select value={form.operario_id||""} onChange={e=>f("operario_id",e.target.value)} style={inputStyle}><option value="">Sin asignar</option>{ops.map(o=><option key={o.id} value={o.id}>{o.nombre}</option>)}</select></FieldGroup>
          </div>
          <AvisoRepuesto info={repuesto} form={form} onCambio={v=>f("sin_repuesto",v)}/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14}}>
            <FieldGroup label="Descripción del problema"><textarea value={form.descripcion||""} onChange={e=>f("descripcion",e.target.value)} style={{...inputStyle,minHeight:70,resize:"vertical"}} placeholder="Qué reporta el cliente..."/></FieldGroup>
            <FieldGroup label="Notas internas"><textarea value={form.notas||""} onChange={e=>f("notas",e.target.value)} style={{...inputStyle,minHeight:70,resize:"vertical"}} placeholder="Observaciones del técnico..."/></FieldGroup>
          </div>
          <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
            <button style={ghostButtonStyle} onClick={()=>setShow(false)}>Cancelar</button>
            <button style={primaryButtonStyle} onClick={save} disabled={saving}>{saving?"Guardando...":"Guardar orden"}</button>
          </div>
        </div>
      )}
      {filtered.length===0&&<Empty icon="🔧" text="Sin órdenes que coincidan"/>}
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {filtered.map(r=>{
          const op=ops.find(o=>o.id===r.operario_id)
          const st=ESTADO_COLOR[r.estado]||{}
          return(
            <div key={r.id} style={{...cardStyle,borderLeft:`4px solid ${estaActiva(r)?AREA[areaDe(r)].color:C.border}`}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:12,flexWrap:"wrap"}}>
                <div style={{flex:1,minWidth:180}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap"}}>
                    <span style={{fontWeight:800,fontSize:14}}>{r.nro_orden}</span>
                    <span style={badgeStyle(st)}>{r.estado}</span>
                    {op&&<span style={{fontSize:11,color:C.accent3,background:"rgba(123,97,255,.1)",padding:"2px 8px",borderRadius:20}}>👤 {op.nombre}</span>}
                  </div>
                  <div style={{fontWeight:700,fontSize:15}}>{r.cliente_nombre||"—"}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:2}}>{r.marca} {r.modelo} · {r.tipo}</div>
                  {r.descripcion&&<div style={{fontSize:12,color:C.muted,marginTop:4,fontStyle:"italic"}}>"{r.descripcion.slice(0,80)}{r.descripcion.length>80?"...":""}"</div>}
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <div style={{fontSize:22,fontWeight:800,color:C.accent}}>{fmtMoney(r.precio_total)}</div>
                  <div style={{fontSize:11,color:C.muted}}>Rep: {fmtMoney(r.costo_pieza)} · MO: {fmtMoney(r.precio_mo)}</div>
                  <div style={{fontSize:11,color:C.muted,marginTop:2}}>{fmtDate(r.fecha)}</div>
                </div>
              </div>
              <div style={{display:"flex",gap:8,marginTop:12,paddingTop:10,borderTop:`1px solid ${C.border}`,flexWrap:"wrap"}}>
                <select value={r.estado} onChange={e=>cambiarEstado(r,e.target.value)} style={{...inputStyle,maxWidth:180,padding:"6px 10px",fontSize:12}}>
                  {ESTADOS.map(e=><option key={e}>{e}</option>)}
                </select>
                <button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>openEdit(r)}>✏️ Editar</button>
                {estaActiva(r)&&<select aria-label="Área" value={areaDe(r)} onChange={e=>cambiarArea(r,e.target.value)} style={{...inputStyle,maxWidth:170,padding:"6px 10px",fontSize:12,color:AREA[areaDe(r)].color,fontWeight:700}}>{AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select>}
                {r.cliente_tel&&<button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px",color:"#25d366",borderColor:"#25d366"}} onClick={()=>avisarCliente(r)}>📲 Pasar novedad</button>}
                {r.cliente_email&&<button style={{...ghostButtonStyle,fontSize:12,padding:"6px 12px"}} onClick={()=>window.open(mailLink(r.cliente_email,`Microfix - ${r.nro_orden}`,`Hola ${r.cliente_nombre},\n\nOrden: ${r.nro_orden}\nDispositivo: ${r.marca} ${r.modelo}\nEstado actual: ${r.estado}\n\nEquipo Microfix`))}>📧 Mail</button>}
                {admin&&<button style={{...dangerButtonStyle,marginLeft:"auto"}} onClick={()=>del(r.id)}>Eliminar</button>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
