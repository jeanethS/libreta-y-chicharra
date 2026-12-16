// Ensayo offline: ajusta el factor de umbral de plaza/piloto/lona.mjs con diferencias
// por celda etiquetadas. No toca producción ni usa fotos reales.
// Uso: node scripts/ensayo-lona.mjs [semilla]
import { fileURLToPath } from 'node:url'

export const FACTOR_ACTUAL=.3
const CANDIDATOS=Array.from({length:21},(_,i)=>(100+25*i)/1000)

// Misma regla que comparar() en lona.mjs, con el factor como parámetro.
export const decidir=(base,actual,factor)=>actual<Math.min(.08,base*factor)

function medir(muestras,factor) {
  const r={aciertos:0,falsas:0,omitidas:0}
  for (const s of muestras) {
    const alerta=decidir(s.base,s.actual,factor)
    if (alerta && s.retirada) r.aciertos++
    else if (alerta) r.falsas++
    else if (s.retirada) r.omitidas++
  }
  const alertas=r.aciertos+r.falsas, reales=r.aciertos+r.omitidas
  // una falsa alarma molesta más que una omisión: la persona revisa de todos modos
  return {...r,costo:2*r.falsas+r.omitidas,
    precision:alertas?r.aciertos/alertas:1,recall:reales?r.aciertos/reales:1}
}

export function ajustarUmbral(muestras,{entrenar,probar}) {
  if (entrenar.some(p=>probar.includes(p))) throw Error('Los puestos de entrenamiento y prueba deben estar separados.')
  if (muestras.some(s=>s.evidencia!=='simulada' && s.evidencia!=='real')) throw Error('Cada muestra necesita su evidencia etiquetada.')
  const de=puestos=>muestras.filter(s=>puestos.includes(s.puesto))
  const train=de(entrenar), test=de(probar)
  if (!train.length || !test.length) throw Error('Faltan muestras de entrenamiento o de prueba.')
  const costo=f=>medir(train,f).costo
  // gana el menor costo; en empate, el factor más cercano al actual
  const factor=CANDIDATOS.reduce((a,b)=>
    costo(b)<costo(a) || (costo(b)===costo(a) && Math.abs(b-FACTOR_ACTUAL)<Math.abs(a-FACTOR_ACTUAL)) ? b : a)
  const actual=medir(test,FACTOR_ACTUAL), nuevo=medir(test,factor)
  const aplicado=nuevo.costo<actual.costo && factor!==FACTOR_ACTUAL
  return {
    evidencia:[...new Set(muestras.map(s=>s.evidencia))].join('+'),
    factor:aplicado?factor:FACTOR_ACTUAL,propuesto:factor,aplicado,
    entrenamiento:{actual:medir(train,FACTOR_ACTUAL),nuevo:medir(train,factor)},
    prueba:{actual,nuevo,final:aplicado?nuevo:actual},
  }
}

export function muestrasSimuladas(semilla=1) {
  let s=semilla>>>0
  const azar=()=>{ s=(s+0x6D2B79F5)>>>0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296 }
  const entre=(a,b)=>a+(b-a)*azar()
  const muestras=[]
  for (let p=1;p<=6;p++) for (let c=0;c<20;c++) {
    const base=entre(.06,.3), retirada=azar()<.4
    const razon=retirada ? entre(0,.55) : azar()<.1 ? entre(.35,.6) : entre(.6,1.1)
    muestras.push({puesto:'p'+p,base,actual:base*razon,retirada,evidencia:'simulada'})
  }
  return muestras
}

const pct=v=>Math.round(v*100)+'%'
const linea=(n,m)=>`${n}: ${m.aciertos} ok, ${m.falsas} falsas, ${m.omitidas} omitidas, P ${pct(m.precision)} R ${pct(m.recall)}`

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const semilla=Number(process.argv[2]||1)
  const r=ajustarUmbral(muestrasSimuladas(semilla),{entrenar:['p1','p2','p3','p4'],probar:['p5','p6']})
  console.log(`Evidencia ${r.evidencia}, no son fotos reales.`)
  console.log(`Semilla ${semilla}. Entrenan p1-p4, prueba p5-p6.`)
  console.log(linea('Entrena actual',r.entrenamiento.actual))
  console.log(linea('Entrena nuevo ',r.entrenamiento.nuevo))
  console.log(linea('Prueba actual ',r.prueba.actual))
  console.log(linea('Prueba nuevo  ',r.prueba.nuevo))
  console.log(r.aplicado
    ? `Umbral ${FACTOR_ACTUAL} a ${r.factor}: mejora en prueba.`
    : `Se queda en ${FACTOR_ACTUAL}: ${r.propuesto} no mejora en prueba (rollback).`)
}
