import { useState } from "react"
import { demorado, sinCerrar } from "../logic/cierre.js"
import { estadoTexto } from "../config/catalogs.js"
import { puede } from "../logic/acceso.js"
import { CargaEquipo } from "../components/tecnico/CargaEquipo.jsx"
import { PorConfirmar } from "../components/board/PorConfirmar.jsx"
import { Tablero } from "../components/board/Tablero.jsx"
import { Empty } from "../components/common/Empty.jsx"
import { diasSinNovedad, novedadesPendientes } from "../logic/areas.js"
import { getDashboardStats } from "../logic/dashboard.js"
import { C, cardStyle, ghostButtonStyle } from "../styles/theme.js"
import { fmtMoney, today } from "../utils/formatters.js"

export function Dashboard(props){
  const {reps,ops,compras,clients,stock,gastos,setTab,cambiarArea,cambiarEstado,avisarCliente,marcarAvisado,perfil,entregas}=props
  const mes=today().slice(0,7)
  const {activas,listos,ingresos,ganancia,stockBajo}=getDashboardStats(reps,clients,stock,gastos,mes)
  const [mias,setMias]=useState(false)
  const misOrdenes=perfil.operario_id?reps.filter(r=>r.operario_id===perfil.operario_id):[]
  const misActivas=activas.filter(r=>r.operario_id===perfil.operario_id).length
  const novedades=novedadesPendientes(reps)
  const hora=new Date().getHours()
  const saludo=hora<12?"Buenos días":hora<20?"Buenas tardes":"Buenas noches"
  const Stat=({icon,val,sub,color,onClick})=>(
    <div onClick={onClick} style={{...cardStyle,cursor:onClick?"pointer":"default",flex:1,minWidth:130,transition:"border-color .2s"}}
      onMouseEnter={e=>onClick&&(e.currentTarget.style.borderColor=color)}
      onMouseLeave={e=>onClick&&(e.currentTarget.style.borderColor=C.border)}>
      <div style={{fontSize:22,marginBottom:4}}>{icon}</div>
      <div style={{fontSize:26,fontWeight:800,color,lineHeight:1}}>{val}</div>
      <div style={{fontSize:11,color:C.muted,marginTop:4,textTransform:"uppercase",letterSpacing:".5px"}}>{sub}</div>
    </div>
  )
  return(
    <div>
      <div style={{marginBottom:20}}>
        <div style={{fontSize:22,fontWeight:800,letterSpacing:"-.5px"}}>{saludo}, <span style={{color:C.accent}}>{perfil.nombre||perfil.email}</span> 👋</div>
        <div style={{fontSize:12,color:C.muted,marginTop:2}}>{new Date().toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"})}</div>
      </div>
      {perfil.operario_id&&<button onClick={()=>setMias(m=>!m)} aria-pressed={mias} style={{...ghostButtonStyle,marginBottom:12,...(mias?{borderColor:C.accent,color:C.accent}:{color:C.text})}}>👤 {mias?"Ver todo el taller":`Ver solo mis tareas (${misActivas})`}</button>}
      {sinCerrar(entregas).filter(e=>demorado(e)).length>0&&<button onClick={()=>setTab("compras")} style={{...ghostButtonStyle,width:"100%",textAlign:"left",color:"#ff8fa3",borderColor:C.danger,marginBottom:12,padding:14}}>⚠️ {sinCerrar(entregas).filter(e=>demorado(e)).length} repuesto(s) sin aclarar hace 2 días o más: {[...new Set(sinCerrar(entregas).filter(e=>demorado(e)).map(e=>ops.find(o=>o.id===e.operario_id)?.nombre||"sin técnico"))].join(", ")}</button>}
      <CargaEquipo {...props}/>
      <PorConfirmar {...props}/>
      <Tablero {...{reps:mias?misOrdenes:reps,ops,compras,setTab,cambiarArea,cambiarEstado,perfil}}/>
      <div style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:20}}>
        <Stat icon="🔧" val={activas.length} sub="En proceso" color={C.accent3} onClick={()=>setTab("reps")}/>
        <Stat icon="✅" val={listos.length} sub="Listas p/ entregar" color={C.accent} onClick={()=>setTab("reps")}/>
        {puede(perfil,"finanzas")&&<Stat icon="💰" val={fmtMoney(ingresos)} sub="Ingresos del mes" color="#35d07f" onClick={()=>setTab("finanzas")}/>}
        {puede(perfil,"finanzas")&&<Stat icon="📈" val={fmtMoney(ganancia)} sub="Ganancia neta" color={ganancia>=0?"#35d07f":C.danger} onClick={()=>setTab("finanzas")}/>}
        <Stat icon="📦" val={stockBajo.length} sub="Stock bajo" color={stockBajo.length>0?C.warn:C.muted} onClick={()=>setTab("stock")}/>
        <Stat icon="👥" val={clients.length} sub="Clientes" color={C.accent2} onClick={()=>setTab("clients")}/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16}}>
        <div style={cardStyle}>
          <div style={{fontSize:12,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:".7px",marginBottom:14}}>📣 Pasar novedades a clientes {novedades.length>0&&<b style={{background:C.danger,color:"#fff",borderRadius:20,padding:"2px 8px",marginLeft:6}}>{novedades.length}</b>}</div>
          {novedades.length===0&&<Empty icon="👍" text="Todos los clientes están al día"/>}
          {novedades.map(r=>(
            <div key={r.id} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderBottom:`1px solid ${C.border}`,flexWrap:"wrap"}}>
              <div style={{flex:1,minWidth:150}}>
                <div style={{fontWeight:700,fontSize:13}}>{r.cliente_nombre||"—"}</div>
                <div style={{fontSize:11,color:C.muted}}>{r.nro_orden} · {r.marca} {r.modelo} · {estadoTexto(r.estado)} · <b style={{color:C.danger}}>{diasSinNovedad(r)} días sin aviso</b></div>
              </div>
              {r.cliente_tel&&<button style={{...ghostButtonStyle,fontSize:11,padding:"6px 10px",color:"#25d366",borderColor:"#25d366"}} onClick={()=>avisarCliente(r)}>📲 Avisar</button>}
              <button style={{...ghostButtonStyle,fontSize:11,padding:"6px 10px"}} onClick={()=>marcarAvisado(r)}>Ya le avisé</button>
            </div>
          ))}
        </div>
        <div style={cardStyle}>
          <div style={{fontSize:12,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:".7px",marginBottom:14}}>Alertas</div>
          {listos.map(r=>(
            <div key={r.id} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderBottom:`1px solid ${C.border}`,fontSize:12}}>
              <span>✅</span>
              <div style={{flex:1}}>{r.cliente_nombre} — {r.marca} {r.modelo} listo</div>
              {r.cliente_tel&&<button style={{...ghostButtonStyle,fontSize:11,padding:"4px 9px",color:"#25d366",borderColor:"#25d366"}}
                onClick={()=>avisarCliente(r)}>📲</button>}
            </div>
          ))}
          {stockBajo.map(s=>(
            <div key={s.id} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderBottom:`1px solid ${C.border}`,fontSize:12}}>
              <span>⚠️</span><div style={{flex:1,color:C.warn}}>Stock bajo: {s.nombre} ({s.cantidad} unid.)</div>
            </div>
          ))}
          {listos.length===0&&stockBajo.length===0&&<Empty icon="🎉" text="Todo en orden"/>}
        </div>
      </div>
    </div>
  )
}
