import { usa } from "../logic/versiones.js"
import { BotonCerrar } from "../components/common/BotonCerrar.jsx"
import { useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { deleteCliente, saveCliente } from "../services/clientesService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { fmtDate, fmtMoney, mailLink, waLink } from "../utils/formatters.js"
import { textoError } from "../utils/errores.js"

export function Clientes({clients,setClients,reps,toast,uid,admin,perfil,guia,foco}){
  const [search,setSearch]=useState("")
  const [show,setShow]=useState(foco==="nuevo")
  const [form,setForm]=useState({id:"",nombre:"",dni:"",telefono:"",email:"",notas:"",tipo:"final"})
  const [saving,setSaving]=useState(false)
  async function save(){
    if(!form.nombre){toast("Nombre requerido","err");return}
    setSaving(true)
    const payload={user_id:uid,nombre:form.nombre,dni:form.dni||null,telefono:form.telefono,email:form.email,notas:form.notas,tipo:form.tipo||"final"}
    const{data,error}=await saveCliente(payload,form.id||undefined)
    if(error){setSaving(false);toast(textoError(error),"err");return}
    setClients(xs=>form.id?xs.map(x=>x.id===form.id?data:x):[data,...xs])
    setSaving(false);setShow(false);toast("Cliente guardado")
  }
  async function del(id){
    if(!confirm("Eliminar cliente?"))return
    const{error}=await deleteCliente(id)
    if(error){toast(textoError(error),"err");return}
    setClients(cs=>cs.filter(c=>c.id!==id));toast("Eliminado","warn")
  }
  const conGremio=usa(perfil,"gremio"),taller=guia?.taller||"Microfix"
  const [tipo,setTipo]=useState("")
  // Equipos que entraron en los últimos 7 días, por tipo de cliente
  const semana=reps.filter(r=>Date.now()-new Date(r.created_at)<7*86400000),delGremio=semana.filter(r=>clients.find(c=>c.id===r.cliente_id)?.tipo==="gremio").length
  const filtered=clients.filter(c=>(!tipo||(c.tipo||"final")===tipo)&&(!search||[c.nombre,c.dni,c.telefono,c.email].some(x=>x?.toLowerCase().includes(search.toLowerCase()))))
  return(
    <div>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:18,flexWrap:"wrap"}}>
        <div style={{flex:1}}><div style={{fontSize:20,fontWeight:800}}>👥 Clientes</div><div style={{fontSize:12,color:C.muted}}>{clients.length} registrados{conGremio&&` · últimos 7 días: ${semana.length-delGremio} equipos de cliente final y ${delGremio} del gremio`}</div></div>
        <button style={primaryButtonStyle} onClick={()=>{setForm({id:"",nombre:"",dni:"",telefono:"",email:"",notas:"",tipo:"final"});setShow(true)}}>+ Nuevo cliente</button>
      </div>
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Buscar..." style={{...inputStyle,maxWidth:300,marginBottom:16}}/>
      {conGremio&&<select aria-label="Tipo de cliente" value={tipo} onChange={e=>setTipo(e.target.value)} style={{...inputStyle,width:"auto",marginLeft:8}}><option value="">Todos</option><option value="final">Cliente final</option><option value="gremio">Gremio</option></select>}
      {show&&(
        <div data-campos style={{...cardStyle,marginBottom:16,borderColor:C.accent}}>
          <BotonCerrar onClick={()=>setShow(false)}/>
          <div style={{fontWeight:700,marginBottom:14}}>{form.id?"Editar":"Nuevo cliente"}</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:12}}>
            <FieldGroup label="Nombre"><input autoFocus value={form.nombre} onChange={e=>setForm(p=>({...p,nombre:e.target.value}))} style={inputStyle} placeholder="Nombre y apellido"/></FieldGroup>
            <FieldGroup label="DNI"><input value={form.dni||""} onChange={e=>setForm(p=>({...p,dni:e.target.value}))} style={inputStyle} placeholder="30123456" inputMode="numeric"/></FieldGroup>
            <FieldGroup label="Teléfono"><input value={form.telefono||""} onChange={e=>setForm(p=>({...p,telefono:e.target.value}))} style={inputStyle} placeholder="1123456789" type="tel"/></FieldGroup>
            <FieldGroup label="Email"><input value={form.email||""} onChange={e=>setForm(p=>({...p,email:e.target.value}))} style={inputStyle} placeholder="email@..."/></FieldGroup>
          </div>
          {conGremio&&<div style={{marginBottom:12,maxWidth:260}}><FieldGroup label="Tipo"><select aria-label="Tipo" value={form.tipo||"final"} onChange={e=>setForm(p=>({...p,tipo:e.target.value}))} style={inputStyle}><option value="final">Cliente final</option><option value="gremio">Gremio (técnico o local)</option></select></FieldGroup></div>}
          <FieldGroup label="Notas"><textarea value={form.notas||""} onChange={e=>setForm(p=>({...p,notas:e.target.value}))} style={{...inputStyle,minHeight:60,resize:"vertical"}}/></FieldGroup>
          <div style={{display:"flex",gap:10,justifyContent:"flex-end",marginTop:12}}>
            <button style={ghostButtonStyle} onClick={()=>setShow(false)}>Cancelar</button>
            <button data-principal style={primaryButtonStyle} onClick={save} disabled={saving}>{saving?"Guardando...":"Guardar"}</button>
          </div>
        </div>
      )}
      {filtered.length===0&&<Empty icon="👥" text="Sin clientes registrados"/>}
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {filtered.map(c=>{
          const cReps=reps.filter(r=>r.cliente_id===c.id)
          const lastRep=cReps[0]
          const totalGas=cReps.reduce((a,r)=>a+(r.precio_total||0),0)
          return(
            <div key={c.id} style={cardStyle}>
              <div style={{display:"flex",alignItems:"flex-start",gap:12,flexWrap:"wrap"}}>
                <div style={{width:44,height:44,background:"color-mix(in srgb, var(--c-accent,#00e5b4) 14%, transparent)",borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,fontWeight:800,color:C.accent,flexShrink:0}}>{c.nombre?.[0]?.toUpperCase()||"?"}</div>
                <div style={{flex:1,minWidth:150}}>
                  <div style={{fontWeight:800,fontSize:15}}>{c.nombre}{conGremio&&c.tipo==="gremio"&&<span style={{color:C.warn,fontSize:12}}> · Gremio</span>}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:2}}>{c.telefono&&<span>📱 {c.telefono}  </span>}{c.email&&<span>📧 {c.email}</span>}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:2}}>{cReps.length} rep. · Total: {fmtMoney(totalGas)}{lastRep&&<span>  · Última: {fmtDate(lastRep.fecha)}</span>}</div>
                </div>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {c.telefono&&<button style={{...ghostButtonStyle,fontSize:11,padding:"5px 10px",color:"#25d366",borderColor:"#25d366"}} onClick={()=>window.open(waLink(c.telefono,`Hola ${c.nombre}! Te escribimos de ${taller}. Como estas?`),"_blank")}>📲 WA</button>}
                  {c.telefono&&lastRep&&<button style={{...ghostButtonStyle,fontSize:11,padding:"5px 10px",color:"#25d366",borderColor:"#25d366"}} onClick={()=>window.open(waLink(c.telefono,`Hola ${c.nombre}! Tu ${lastRep.marca} ${lastRep.modelo} esta listo para retirar en ${taller}! ✅`),"_blank")}>📲 Listo</button>}
                  {c.email&&<button style={{...ghostButtonStyle,fontSize:11,padding:"5px 10px"}} onClick={()=>window.open(mailLink(c.email,`Novedades ${taller}`,`Hola ${c.nombre}!\n\nGracias por confiar en ${taller}.\n\nEquipo ${taller}`))}>📧</button>}
                  <button style={{...ghostButtonStyle,fontSize:11,padding:"5px 10px"}} onClick={()=>{setForm({...c});setShow(true)}}>✏️</button>
                  {admin&&<button style={{...dangerButtonStyle,fontSize:11,padding:"5px 10px"}} onClick={()=>del(c.id)}>🗑</button>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
