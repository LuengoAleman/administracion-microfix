import { BotonCerrar } from "../components/common/BotonCerrar.jsx"
import { useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { AREA, AREAS } from "../config/areas.js"
import { usa } from "../logic/versiones.js"
import { falta } from "../logic/presencia.js"
import { diasEnArea, enTrabajo } from "../logic/areas.js"
import { deleteOperario, saveOperario } from "../services/operariosService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { waLink } from "../utils/formatters.js"
import { textoError } from "../utils/errores.js"

export function Operarios({ops,setOps,reps,toast,uid,admin,perfil,guia,reload}){
  const [show,setShow]=useState(false)
  const [form,setForm]=useState({id:"",nombre:"",telefono:"",email:"",rol:"Técnico",area:""})
  const [saving,setSaving]=useState(false)
  async function save(){
    if(!form.nombre||!form.telefono){toast("Nombre y teléfono requeridos","err");return}
    setSaving(true)
    const payload={user_id:uid,nombre:form.nombre,telefono:form.telefono,email:form.email,rol:form.rol,externo:!!form.externo,area:form.area||null}
    const{data,error}=await saveOperario(payload,form.id||undefined)
    if(error){setSaving(false);toast(textoError(error),"err");return}
    setOps(xs=>form.id?xs.map(x=>x.id===form.id?{...data,motivo:x.motivo}:x):[data,...xs])
    setSaving(false);setShow(false);toast("Operario guardado")
  }
  async function ausentar(o){
    const{data,error}=await saveOperario({ausente:!o.ausente},o.id)
    if(error){toast(textoError(error),"err");return}
    setOps(xs=>xs.map(x=>x.id===o.id?{...data,motivo:data.ausente?"no está viniendo":""}:x));toast(data.ausente?`${o.nombre} no recibe trabajo hasta que vuelva`:`${o.nombre} vuelve a recibir trabajo cuando inicie sesión`);reload()
  }
  async function del(id){
    if(!confirm("Eliminar operario?"))return
    const{error}=await deleteOperario(id)
    if(error){toast(textoError(error),"err");return}
    setOps(os=>os.filter(o=>o.id!==id));toast("Eliminado","warn")
  }
  return(
    <div>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:18}}>
        <div style={{flex:1}}><div style={{fontSize:20,fontWeight:800}}>🧑‍🔧 Operarios</div><div style={{fontSize:12,color:C.muted}}>{ops.length} registrados</div></div>
        {admin&&<button style={primaryButtonStyle} onClick={()=>{setForm({id:"",nombre:"",telefono:"",email:"",rol:"Técnico",area:""});setShow(true)}}>+ Agregar</button>}
      </div>
      {show&&(
        <div data-campos style={{...cardStyle,marginBottom:16,borderColor:C.accent3}}>
          <BotonCerrar onClick={()=>setShow(false)}/>
          <div style={{fontWeight:700,marginBottom:14}}>Operario</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <FieldGroup label="Nombre"><input value={form.nombre} onChange={e=>setForm(p=>({...p,nombre:e.target.value}))} style={inputStyle} placeholder="Nombre"/></FieldGroup>
            <FieldGroup label="WhatsApp (sin 0 ni 15)"><input value={form.telefono||""} onChange={e=>setForm(p=>({...p,telefono:e.target.value}))} style={inputStyle} placeholder="1145678901" type="tel"/></FieldGroup>
            <FieldGroup label="Email"><input value={form.email||""} onChange={e=>setForm(p=>({...p,email:e.target.value}))} style={inputStyle} placeholder="email@..."/></FieldGroup>
            <FieldGroup label="Área"><select value={form.area||""} onChange={e=>setForm(p=>({...p,area:e.target.value}))} style={inputStyle}><option value="">Sin área</option>{AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></FieldGroup>
            <FieldGroup label="Rol"><select value={form.rol} onChange={e=>setForm(p=>({...p,rol:e.target.value}))} style={inputStyle}>{["Técnico","Técnico Jefe","Recepción","Asistente"].map(r=><option key={r}>{r}</option>)}</select></FieldGroup>
          </div>
          {usa(perfil,"externos")&&<label style={{display:"block",margin:"0 0 12px"}}><input type="checkbox" checked={!!form.externo} onChange={e=>setForm(p=>({...p,externo:e.target.checked}))}/> Trabaja afuera del local (externo)</label>}
          <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
            <button style={ghostButtonStyle} onClick={()=>setShow(false)}>Cancelar</button>
            <button data-principal style={primaryButtonStyle} onClick={save} disabled={saving}>{saving?"Guardando...":"Guardar"}</button>
          </div>
        </div>
      )}
      {ops.length===0&&<Empty icon="🧑‍🔧" text="Sin operarios. Agregá a tu equipo."/>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(270px,1fr))",gap:12}}>
        {ops.map(o=>{
          const asig=reps.filter(r=>r.operario_id===o.id&&enTrabajo(r))
          return(
            <div key={o.id} style={{...cardStyle,borderColor:AREA[o.area]?.color||"color-mix(in srgb, var(--c-accent3,#a58bff) 30%, transparent)"}}>
              <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
                <div style={{width:44,height:44,background:"color-mix(in srgb, var(--c-accent3,#a58bff) 15%, transparent)",borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,fontWeight:800,color:C.accent3}}>{o.nombre?.[0]?.toUpperCase()||"?"}</div>
                <div><div style={{fontWeight:800,fontSize:15}}>{o.nombre}</div><div style={{fontSize:12,color:C.accent3}}>{o.rol}</div>{AREA[o.area]&&<div style={{fontSize:12,fontWeight:700,color:AREA[o.area].color}}>{AREA[o.area].icon} {AREA[o.area].label}</div>}</div>
              </div>
              <div style={{fontSize:13,fontWeight:700,marginBottom:8,color:falta(o)?C.warn:"#35d07f"}}>{falta(o)?`⚪ No se le asigna trabajo: ${o.motivo||"no está viniendo"}`:o.externo?"🚚 Trabaja afuera":"🟢 Disponible"}</div>
              <div style={{fontSize:12,color:C.muted,marginBottom:10}}>📱 {o.telefono||"—"}{o.email&&<><br/>📧 {o.email}</>}</div>
              <div style={{fontSize:12,padding:"8px 12px",background:"color-mix(in srgb, var(--c-accent3,#a58bff) 7%, transparent)",borderRadius:7,border:"1px solid color-mix(in srgb, var(--c-accent3,#a58bff) 20%, transparent)",marginBottom:12}}>{asig.length} tarea(s) activa(s)</div>
              {usa(perfil,"externos")&&o.externo&&<div style={{fontSize:13,marginBottom:12}}><b style={{color:C.warn}}>🚚 Externo</b>{asig.map(r=><div key={r.id}>{r.nro_orden} · {r.modelo}: <b>{diasEnArea(r)} días afuera</b></div>)}</div>}
              <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                {o.telefono&&<button style={{...ghostButtonStyle,fontSize:11,padding:"6px 11px",color:"#25d366",borderColor:"#25d366"}} onClick={()=>window.open(waLink(o.telefono,`Hola ${o.nombre}! Recordatorio ${guia?.taller||"Microfix"}: tenes ${asig.length} tarea(s) activa(s) asignada(s).`),"_blank")}>📲 Notificar</button>}
                {admin&&<button aria-pressed={!!o.ausente} style={{...ghostButtonStyle,fontSize:12,padding:"6px 11px",color:o.ausente?C.accent:C.warn}} onClick={()=>ausentar(o)}>{o.ausente?"✓ Volvió a trabajar":"🚫 No está viniendo"}</button>}
                {admin&&<button style={{...ghostButtonStyle,fontSize:11,padding:"6px 11px"}} onClick={()=>{setForm({...o});setShow(true)}}>✏️ Editar</button>}
                {admin&&<button style={{...dangerButtonStyle,fontSize:11,padding:"6px 11px"}} onClick={()=>del(o.id)}>🗑</button>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )

}
