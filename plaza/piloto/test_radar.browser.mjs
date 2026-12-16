export async function probarRadar(){
  const previa=sessionStorage.getItem('sesion')
  const marco=document.createElement('iframe')
  document.body.append(marco)
  try {
    sessionStorage.setItem('sesion','ficticia')
    await new Promise(resolve=>{marco.onload=resolve; marco.src='/entregas/'})
    const w=marco.contentWindow
    const zona=w.document.querySelector('#entregas-privadas')
    if(!zona || zona.hidden) throw Error('Falta el radar privado')
    const pedido={id:'a1',puesto:'puesto1',pieza:'uno',estado:'confirmado',aviso:'cerca',vence:Math.floor(Date.now()/1000)+60}
    const datos={puestos:[{id:'puesto1',nombre:'Luna',piezas:[{id:'uno',nombre:'Anillo'}]}],pedidos:[pedido]}
    w.fetch=async (_,opciones)=>{
      if(JSON.parse(opciones.body).accion!=='ver') throw Error('Solo se permite consultar')
      return w.Response.json(datos)
    }
    const boton=zona.querySelector('button')
    const listo=async()=>{
      const fin=Date.now()+3000
      while(boton.disabled && Date.now()<fin) await new Promise(resolve=>setTimeout(resolve,20))
      if(boton.disabled) throw Error('El radar no terminó la consulta')
    }
    const refrescar=async()=>{
      await listo()
      boton.click()
      await listo()
    }
    await refrescar()
    if(!zona.textContent.includes('Anillo') || !zona.textContent.includes('Cerca')) throw Error('Falta la llegada')
    const consultar=w.fetch
    let responder
    w.fetch=()=>new Promise(resolve=>{responder=resolve})
    boton.click()
    sessionStorage.setItem('sesion','otra')
    responder(w.Response.json(datos))
    await listo()
    if(zona.textContent.includes('Anillo')) throw Error('El radar conservó entregas de otra sesión')
    w.fetch=consultar
    sessionStorage.setItem('sesion','ficticia')
    pedido.vence=1
    await refrescar()
    if(!zona.textContent.includes('Anillo') || zona.textContent.includes('Cerca')) throw Error('Aviso vencido')
    w.fetch=async()=>new w.Response('',{status:403})
    await refrescar()
    if(zona.textContent.includes('Anillo')) throw Error('El radar conservó datos sin acceso')
  } finally {
    marco.remove()
    if(previa===null) sessionStorage.removeItem('sesion')
    else sessionStorage.setItem('sesion',previa)
  }
}
