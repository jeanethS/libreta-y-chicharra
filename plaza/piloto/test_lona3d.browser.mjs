export async function probarLona(){
  const marco=document.createElement('iframe')
  marco.width=350
  marco.src='/piloto/lona.html'
  document.body.append(marco)
  try{
    await new Promise(resolve=>{marco.onload=resolve})
    const d=marco.contentDocument, $=id=>d.getElementById(id)
    if(!$('girarLona')) throw Error('Faltan controles de lona')
    if(d.createElement('canvas').getContext('webgl2')){
      for(let i=0;i<100 && $('espacio').hidden;i++) await new Promise(r=>setTimeout(r,50))
      if($('espacio').hidden || !$('vista').hidden) throw Error('Sin vista espacial')
      $('modo').click()
      if($('vista').hidden) throw Error('No abrió la vista plana')
      $('modo').click()
    }
    $('ejemplo').click()
    if(!$('estado').textContent.includes('1, 3, 5')) throw Error('Faltan propuestas')
    for(const i of [0,2,4]) $('opciones').children[i].click()
    $('evaluar').click()
    if(!$('resultado').textContent.includes('3 de 3')) throw Error('Falló la revisión manual')
  }finally{marco.remove()}
}

export async function probarFotos(){
  const marco=document.createElement('iframe')
  marco.width=320
  marco.src='/piloto/lona.html'
  document.body.append(marco)
  try{
    await new Promise(resolve=>{marco.onload=resolve})
    const d=marco.contentDocument, $=id=>d.getElementById(id)
    const lienzo=d.createElement('canvas'), c=lienzo.getContext('2d')
    lienzo.width=600
    lienzo.height=400
    c.fillStyle='white'
    c.fillRect(0,0,600,400)
    c.fillStyle='black'
    for(let i=0;i<5;i++) c.fillRect(60+i%3*200,i<3?60:260,80,80)
    for(let n=1;n<=2;n++){
      const blob=await new Promise(resolve=>lienzo.toBlob(resolve))
      await $('archivo').onchange({target:{files:[new File([blob],'prueba.png',{type:'image/png'})]}})
      if($('vista').hidden) throw Error('Falta la foto para calibrar')
      const r=$('vista').getBoundingClientRect()
      for(const client of [[r.left,r.top],[r.right,r.top],[r.right,r.bottom],[r.left,r.bottom]])
        $('vista').onclick({clientX:client[0],clientY:client[1]})
      $('ver').click()
      if($('alerta').textContent) throw Error($('alerta').textContent)
      c.fillStyle='white'
      c.fillRect(200,0,200,200)
    }
    if(!$('estado').textContent.includes('en 2.')) throw Error('No detectó la pieza retirada')
    if(d.documentElement.scrollWidth>320) throw Error('Lona fuera de pantalla')
  }finally{marco.remove()}
}
