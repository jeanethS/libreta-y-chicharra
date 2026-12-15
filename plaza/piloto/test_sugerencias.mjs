import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sugerir, categoriaPorNombre, contarCorrecciones } from './sugerencias.mjs'

const lienzo = (w=200,h=200)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(255)})
function cuadro({width,data},x0,y0,lado,color,grosor=lado) {
  for (let y=y0;y<y0+lado;y++) for (let x=x0;x<x0+lado;x++)
    if (x-x0<grosor || y-y0<grosor || x0+lado-1-x<grosor || y0+lado-1-y<grosor) data.set([...color,255],4*(y*width+x))
}
const marca = (x,y,lado,{width,height})=>[Math.round((x+lado/2)/width*1e4),Math.round((y+lado/2)/height*1e4)]

test('aro chico sugiere anillo con color y baja confianza',()=>{
  const f = lienzo(); cuadro(f,20,20,30,[30,90,160],4)
  const s = sugerir(f,marca(20,20,30,f))
  assert.equal(s.categoria,'anillo')
  assert.equal(s.nombre,'Anillo tono azul')
  assert.equal(s.confianza,'baja')
  assert.equal(s.origen,'heurística')
  assert.match(s.descripcion,/azul/)
  assert.ok(s.descripcion.length<=120)
})
test('aro grande sugiere collar y pieza sólida queda en otra',()=>{
  const f = lienzo(); cuadro(f,40,40,120,[200,30,30],5); cuadro(f,10,10,20,[20,20,20])
  assert.equal(sugerir(f,marca(40,40,120,f)).categoria,'collar')
  const s = sugerir(f,marca(10,10,20,f))
  assert.equal(s.categoria,'otra')
  assert.equal(s.nombre,'Pieza tono negro')
})
test('el nombre que escribe la dueña manda sobre la forma',()=>{
  const f = lienzo(); cuadro(f,20,20,30,[30,160,60],4)
  const s = sugerir(f,marca(20,20,30,f),'Aretes de chaquira')
  assert.equal(s.categoria,'aretes')
  assert.equal(s.nombre,'Aretes de chaquira')
  assert.equal(categoriaPorNombre('Arracadas doradas'),'aretes')
  assert.equal(categoriaPorNombre('Gargantilla'),'collar')
  assert.equal(categoriaPorNombre('Sortija'),'anillo')
  assert.equal(categoriaPorNombre('Pulsera'),'')
})
test('sin pieza en la marca o foto inválida no inventa nada',()=>{
  const s = sugerir(lienzo(),[5000,5000])
  assert.deepEqual([s.categoria,s.nombre,s.descripcion],['otra','Pieza',''])
  assert.equal(sugerir(null,[0,0]).categoria,'otra')
})
test('no menciona materiales ni precio',()=>{
  const f = lienzo(); cuadro(f,20,20,30,[220,180,40],4)
  const {nombre,descripcion} = sugerir(f,marca(20,20,30,f))
  assert.doesNotMatch(nombre+' '+descripcion,/oro|plata|chapa|acero|\$|precio|\d/i)
})
test('corre en el dispositivo: el módulo no usa red',()=>{
  assert.doesNotMatch(readFileSync(new URL('./sugerencias.mjs',import.meta.url),'utf8'),/fetch|XMLHttpRequest|sendBeacon|WebSocket|import\(/)
})
test('con diez fotos ficticias cuenta categorías y descripciones corregidas',()=>{
  const colores = [[200,30,30],[30,90,160],[30,160,60],[20,20,20],[220,180,40]]
  const items = Array.from({length:10},(_,i)=>{
    const f = lienzo(); const aro = i%2===0
    cuadro(f,30,30,aro?30:24,colores[i%5],aro?4:24)
    const sugerido = sugerir(f,marca(30,30,aro?30:24,f))
    return {...sugerido,sugerido,editados:new Set()}
  })
  function editar(i,campo,valor) {
    items[i].editados.add(campo)
    items[i][campo] = valor
  }
  editar(0,'categoria','aretes'); editar(3,'categoria','collar'); editar(5,'categoria','anillo')
  editar(1,'descripcion','Hecho a mano'); editar(2,'descripcion','')
  editar(4,'nombre','Anillo de flor')
  editar(6,'descripcion','  '+items[6].descripcion+' ')
  assert.deepEqual(contarCorrecciones(items),{sugeridas:10,nombre:1,categoria:3,descripcion:2})
  assert.deepEqual(contarCorrecciones([{nombre:'x',categoria:'otra',descripcion:''}]),{sugeridas:0,nombre:0,categoria:0,descripcion:0})
})

test('escribir el nombre no cuenta la categoría automática como corrección humana',()=>{
  const sugerido = sugerir(lienzo(),[5000,5000])
  const nombre = 'Aretes azules'
  const item = {...sugerido,sugerido,nombre,categoria:categoriaPorNombre(nombre),editados:new Set(['nombre'])}
  assert.deepEqual(contarCorrecciones([item]),{sugeridas:1,nombre:1,categoria:0,descripcion:0})
  item.editados.add('categoria')
  item.categoria = 'collar'
  assert.equal(contarCorrecciones([item]).categoria,1)
})
