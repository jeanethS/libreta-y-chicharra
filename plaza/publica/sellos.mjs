const bosque = '#123e32', crema = '#fff9e8', oro = '#eeb25a', salvia = '#bcd6b6'
const tramo = (p, a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)))
const suave = x => x * x * (3 - 2 * x)
export const reducido = matchMedia('(prefers-reduced-motion: reduce)')

export function imprimir(c,tipo,radio){
 const paleta=[[salvia,bosque],[oro,bosque],[crema,bosque],[bosque,crema]][tipo]
 const [papel,tinta]=paleta
 c.save();c.scale(radio/100,radio/100)
 c.fillStyle=papel;c.strokeStyle=crema;c.lineWidth=3
 c.beginPath()
 for(let i=0;i<240;i++){
  const theta=i*Math.PI/120,r=tipo===2?96+3*Math.cos(theta*24):98
  c.lineTo(Math.cos(theta)*r,Math.sin(theta)*r)
 }
 c.closePath();c.fill();c.stroke()
 c.strokeStyle=tinta;c.fillStyle=tinta;c.lineWidth=1.3
 for(const r of [86,80]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}
 c.lineWidth=3.2;c.lineJoin='round';c.lineCap='round'
 if(tipo===0||tipo===2){
  const n=tipo===0?12:8
  for(let i=0;i<n;i++){
   c.rotate(2*Math.PI/n)
   c.beginPath();c.moveTo(0,18);c.bezierCurveTo(-21,55,0,79,0,60);c.bezierCurveTo(3,78,16,51,0,18);c.fill()
  }
  c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fill()
 }else if(tipo===1){
  for(let i=0;i<16;i++){
   c.rotate(Math.PI/8);c.beginPath();c.moveTo(0,30);c.lineTo(0,i%2?55:68);c.stroke()
  }
  c.beginPath();c.arc(0,0,22,0,Math.PI*2);c.fill()
 }else{
  c.save();c.translate(0,4);c.scale(2.35,2.35);c.translate(-28,-28)
  c.lineWidth=1.6
  for(let i=0;i<2;i++){
   const ala=new Path2D('M28 17C21 6 9 6 3 8c0 12 4 26 24 31C24 26 14 17 3 8M7 12l14 5m-8 2 6 13M16 22l8 3M24 38q-2 9-9 12c-3-5-3-12-1-17M28 13q0-7-6-10')
   c.stroke(ala);c.translate(56,0);c.scale(-1,1)
  }
  c.fill(new Path2D('M28 13q-8 5 0 29 8-24 0-29'))
  c.beginPath();c.arc(28,12,2.8,0,Math.PI*2);c.fill()
  c.restore()
 }
 c.restore()
}
function sellos(a,p){
 const {ctx:c,w,h,antes}=a
 antes.style.clipPath='inset(0 0 '+100*suave(tramo(p,.31,.73))+'% 0)'
 const d=Math.min(w*.27,h*.54)
 const posiciones=[[.19,.55,-.4],[.79,.44,.3],[.36,.36,-.16],[.56,.56,.22]]
 const entrada=suave(tramo(p,.1,.39)),fin=suave(tramo(p,.59,.92))
 c.globalAlpha=(entrada-fin)*.99;c.fillStyle='#e0d5bb';c.fillRect(0,0,w,h);c.globalAlpha=1
 posiciones.forEach(([x,y,r],i)=>{
  const t=tramo(p,i*.08,.25+i*.08),f=tramo(p,.56+i*.045,.83+i*.05)
  if(!t||f===1)return
  const k=1+2.3*(t-1)**3+1.3*(t-1)**2
  c.save()
  c.translate(w*x,h*(y-.88*f*f))
  c.rotate(r+(1-t)*.62-f*.36)
  c.globalAlpha=1-f*f
  imprimir(c,i,d*k*(i===3?.99:.84))
  c.restore()
 })
}

export function carrusel(bloque, piezas, dibujar) {
  const actual = bloque.querySelector('.actual')
  const duracion = 980
  let indice = 0, cuadro, toque, fin
  function terminar() {
    clearTimeout(fin)
    cancelAnimationFrame(cuadro)
    actual.querySelector('.copy').style.opacity = ''
    bloque.querySelectorAll('.antes, :scope > canvas').forEach(n => n.remove())
    bloque.classList.remove('enCurso')
  }
  function cambiar(paso) {
    terminar()
    const antes = actual.cloneNode(true)
    antes.className = 'antes'
    antes.inert = true
    antes.setAttribute('aria-hidden', 'true')
    indice = (indice + paso + piezas.length) % piezas.length
    dibujar(indice)
    if (reducido.matches) return
    const lienzo = document.createElement('canvas')
    lienzo.setAttribute('aria-hidden', 'true')
    const w = bloque.clientWidth, h = bloque.clientHeight
    const escala = Math.min(devicePixelRatio, 2)
    lienzo.width = w * escala
    lienzo.height = h * escala
    const ctx = lienzo.getContext('2d')
    ctx.scale(escala, escala)
    bloque.append(antes, lienzo)
    bloque.classList.add('enCurso')
    const saliente = antes.querySelector('.copy')
    const entrante = actual.querySelector('.copy')
    const inicio = performance.now()
    function animar(t) {
      const p = Math.max(0, (t - inicio) / duracion)
      if (p >= 1 || reducido.matches || bloque.hidden) {
        terminar()
        return
      }
      saliente.style.opacity = 1 - suave(tramo(p, .17, .34))
      entrante.style.opacity = suave(tramo(p, .65, .82))
      ctx.clearRect(0, 0, w, h)
      sellos({ ctx, w, h, antes }, p)
      cuadro = requestAnimationFrame(animar)
    }
    fin = setTimeout(terminar, duracion)
    animar(inicio)
  }
  bloque.addEventListener('click', e => {
    const boton = e.target.closest('[data-step]')
    if (boton) {
      cambiar(Number(boton.dataset.step))
      if (!boton.isConnected) actual.querySelector('.lead').focus({ preventScroll: true })
    }
  })
  bloque.onpointerdown = e => {
    if (e.isPrimary && e.target.closest('.story')) toque = [e.clientX, e.clientY]
  }
  bloque.onpointercancel = () => { toque = null }
  bloque.onpointerup = e => {
    if (!toque) return
    const dx = e.clientX - toque[0], dy = e.clientY - toque[1]
    toque = null
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.6) return
    const cancelar = ev => { ev.preventDefault(); ev.stopImmediatePropagation() }
    bloque.addEventListener('click', cancelar, { capture: true, once: true })
    setTimeout(() => bloque.removeEventListener('click', cancelar, true), 300)
    cambiar(dx > 0 ? -1 : 1)
  }
  dibujar(indice)
}
