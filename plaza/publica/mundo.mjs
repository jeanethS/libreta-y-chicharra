const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export function enlaces(puestos) {
  return puestos.map(p => ({ id: p.id, nombre: p.nombre, href: p.href || '#/p/' + p.id, color: p.color }))
}

export function marcado(puestos) {
  return enlaces(puestos).map(p => `<a href="${esc(p.href)}">${esc(p.nombre)}</a>`).join('')
}

export function vecino(hrefs, hash, delta) {
  if (!hrefs.length) return ''
  const i = Math.max(0, hrefs.indexOf(hash))
  return hrefs[(i + delta + hrefs.length) % hrefs.length]
}

export function sesionTardia() {
  let vivo = true
  let vista = null
  return {
    get vista() { return vivo ? vista : null },
    tomar(v) {
      if (!vivo) { v?.limpiar(); return false }
      vista = v
      return true
    },
    limpiar() {
      vivo = false
      const actual = vista
      vista = null
      actual?.limpiar()
    },
  }
}

function hayGl() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

function escena(T, canvas, lista, alElegir) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: false })
  r.setSize(960, 480, false)
  const s = new T.Scene()
  const cam = new T.PerspectiveCamera(42, 2, 0.1, 20)
  cam.position.set(0, 2.6, 4.2)
  cam.lookAt(0, 0.2, 0)
  const geos = []
  const mats = []
  s.add(new T.HemisphereLight(0xfff7e0,0xbda28c,2))
  const sol=new T.DirectionalLight(0xffe4bc,2)
  sol.position.set(3,6,4)
  s.add(sol)
  const meshes=[]
  const puestos=lista.map((p,i)=>{
    const grupo=new T.Group()
    const color=p.color==='sol'?0xcc8034:0x287968
    grupo.position.set((i-(lista.length-1)/2)*1.8,0,0)
    grupo.rotation.y=i%2?-.28:.28
    function tabla(x,y,z,w,h,d,tinte){
      const g=new T.BoxGeometry(w,h,d)
      const m=new T.MeshStandardMaterial({color:tinte})
      const parte=new T.Mesh(g,m)
      parte.position.set(x,y,z)
      parte.userData.href=p.href
      grupo.add(parte)
      geos.push(g)
      mats.push(m)
      meshes.push(parte)
      return parte
    }
    tabla(0,.24,0,1.26,.48,.8,0xac6943)
    tabla(0,.5,0,1.36,.06,.88,0xffdfa7)
    for(const x of [-.56,.56]) for(const z of [-.34,.34]) tabla(x,.85,z,.055,.78,.055,0x784d2f)
    for(let j=-3;j<=3;j++){
      const tela=j%2?color:0xffedc8
      tabla(j*.2,1.2,0,.2,.06,1.12,tela).rotation.x=.18
      tabla(j*.2,1.04,.54,.2,.16,.04,tela)
      tabla(j*.15,.57,0,.11,.09,.15,j%2?0xab7490:0xe7ae38)
    }
    s.add(grupo)
    grupo.userData.href=p.href
    return grupo
  })
  const sg = new T.PlaneGeometry(5.2, 3)
  const sm = new T.MeshBasicMaterial({ color: 0xe7d3b0 })
  const suelo = new T.Mesh(sg, sm)
  suelo.rotation.x = -Math.PI / 2
  s.add(suelo)
  geos.push(sg)
  mats.push(sm)
  const ray = new T.Raycaster()
  const ptr = new T.Vector2()
  const pintar = () => r.render(s, cam)
  function marcar(href) {
    for (const mesh of puestos) mesh.scale.setScalar(mesh.userData.href === href ? 1.1 : 1)
    pintar()
  }
  function clic(ev) {
    const b = canvas.getBoundingClientRect()
    if (!b.width || !b.height) return
    ptr.x = ((ev.clientX - b.left) / b.width) * 2 - 1
    ptr.y = -((ev.clientY - b.top) / b.height) * 2 + 1
    ray.setFromCamera(ptr, cam)
    const hit = ray.intersectObjects(meshes)[0]
    if (hit) alElegir(hit.object.userData.href)
  }
  canvas.addEventListener('click', clic)
  pintar()
  return {
    marcar,
    limpiar() {
      canvas.removeEventListener('click', clic)
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      r.dispose()
      r.forceContextLoss()
      canvas.remove()
    },
  }
}

export function montarMundo(ancla, puestos, opt = {}) {
  const lista = enlaces(puestos)
  const hrefs = lista.map(p => p.href)
  const nav = document.createElement('nav')
  nav.className = 'tianguis'
  nav.tabIndex = 0
  nav.setAttribute('aria-label', 'Tianguis en miniatura')
  nav.innerHTML = `${marcado(lista)}<button type="button" data-paso="-1">Puesto anterior</button><button type="button" data-paso="1">Puesto siguiente</button>`
  ancla.insertAdjacentElement('afterend', nav)
  const sesion = sesionTardia()
  let marca = location.hash
  const ir = delta => { location.hash = vecino(hrefs, location.hash, delta) }
  const tecla = e => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    e.preventDefault()
    ir(delta)
  }
  const clicPaso = e => {
    const paso = e.target.closest('[data-paso]')
    if (paso) ir(Number(paso.dataset.paso))
  }
  nav.addEventListener('keydown', tecla)
  nav.addEventListener('click', clicPaso)
  nav.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center'
  const cargar = opt.cargarThree ?? (() => import('/piloto/three.module.js'))
  if ((opt.webgl ?? hayGl()) && lista.length) {
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 160
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'width:100%;height:auto;display:block'
    canvas.style.gridColumn='1/-1'
    nav.prepend(canvas)
    cargar().then(T => {
      const vista = escena(T, canvas, lista, href => {
        location.hash = href
        opt.alElegir?.()
      })
      if (sesion.tomar(vista)) vista.marcar(marca)
    }).catch(() => canvas.remove())
  }
  return {
    marcar(hash) { marca = hash; sesion.vista?.marcar(hash) },
    limpiar() {
      nav.removeEventListener('keydown', tecla)
      nav.removeEventListener('click', clicPaso)
      sesion.limpiar()
      nav.remove()
    },
  }
}
