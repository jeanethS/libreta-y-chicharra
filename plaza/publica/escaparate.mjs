import { resolver } from './catalogo.mjs'

function joya(ruta) {
  const { puesto, pieza } = resolver(ruta)
  const { nombre, precio, foto, estado } = pieza
  return { puesto: puesto.nombre, categoria: 'Joyería', nombre, precio: precio / 100, foto, estado }
}

export const productos = [
  { puesto: 'Aurora', categoria: 'Videojuegos', nombre: 'Consola portátil', precio: 2400,
    nota: 'Usada · con cargador', foto: 'consola.webp',
    datos: {'Modelo': 'Portátil de 64 GB', 'Incluye': 'Cargador y funda. Sin base de TV.', 'Estado': 'Rayón en la parte de atrás. Puedes probarla al recogerla.'} },
  { puesto: 'Casa Sol', categoria: 'K-pop', nombre: 'Set de photocards', precio: 85,
    nota: '3 tarjetas · fanmade', foto: 'photocards.webp',
    datos: {'Colección': 'Luna · edición de primavera', 'Procedencia': 'Diseño de fans. No es mercancía oficial.', 'Formato': '3 tarjetas de 5.5 × 8.5 cm con fundas.'} },
  { puesto: 'Aurora', categoria: 'Ropa', nombre: 'Chamarra de mezclilla', precio: 280,
    nota: 'Talla M · segunda mano', foto: 'chamarra.webp',
    datos: {'Medidas': '53 cm de axila a axila, 58 cm de largo', 'Tela': 'Algodón sin elastano', 'Detalle': 'Puños ligeramente deslavados.'} },
  { puesto: 'Casa Sol', categoria: 'Electrónica', nombre: 'Cámara digital', precio: 1100,
    nota: 'Usada · con batería', foto: 'camara.webp',
    datos: {'Resolución': '12 megapíxeles', 'Incluye': 'Batería, correa y cargador. Sin tarjeta de memoria.', 'Estado': 'Tiene marcas de uso. Puedes probarla al recogerla.'} },
  { ...joya('#/p/aurora/F2'),
    nota: 'Acero · cadena de 45 cm',
    datos: {'Material': 'Acero inoxidable con acabado dorado', 'Medidas': 'Cadena de 45 cm y dije de 2 cm', 'Incluye': 'Cadena, dije y bolsita de tela.'} },
  { puesto: 'Casa Sol', categoria: 'Cosplay', nombre: 'Cosplay de maga', precio: 650,
    nota: 'Talla S · 4 piezas', foto: 'cosplay.webp',
    datos: {'Medidas': 'Busto 84 cm, cintura 68 cm, largo 83 cm', 'Incluye': 'Vestido, capa, moño y cinturón. Sin peluca.', 'Estado': 'Un uso. Dobladillo ajustado.'} },
  { puesto: 'Casa Sol', categoria: 'Electrónica', nombre: 'Audífonos inalámbricos', precio: 390,
    nota: 'Bluetooth · usados', foto: 'audifonos.webp',
    datos: {'Conexión': 'Bluetooth, carga por USB-C', 'Incluye': 'Cable y funda', 'Estado': 'Ambos lados funcionan. Desgaste en la diadema.'} },
  { puesto: 'Casa Sol', categoria: 'Comida', nombre: 'Roles de canela', precio: 95,
    nota: 'Por encargo · caja de 4', foto: 'roles.webp',
    datos: {'Presentación': 'Cuatro roles con glaseado', 'Encargos': 'Hasta el viernes a las 5 de la tarde.', 'Ingredientes': 'Harina de trigo, leche, huevo, azúcar, mantequilla y canela.'} },
  { puesto: 'Aurora', categoria: 'Accesorios', nombre: 'Bolsa de cuentas', precio: 290,
    nota: 'Hecha a mano', foto: 'bolsa.webp',
    datos: {'Medidas': '22 × 15 cm', 'Material': 'Cuentas acrílicas y asa de perlas de imitación', 'Estado': 'Nueva.'} },
  { puesto: 'Aurora', categoria: 'Hogar', nombre: 'Lámpara hongo', precio: 320,
    nota: 'Luz cálida · 32 cm', foto: 'lampara.webp',
    datos: {'Tamaño': '32 cm de alto, pantalla de 22 cm', 'Incluye': 'Foco cálido y cable', 'Estado': 'Funciona. Una pequeña marca en la base.'} },
  { ...joya('#/p/sol/F1'),
    nota: 'Dorado · talla 7',
    datos: {'Presentación': 'Una pieza', 'Color': 'Dorado · talla 7'} },
  { ...joya('#/p/aurora/F1'),
    nota: 'Morado',
    datos: {'Presentación': 'Una pieza', 'Color': 'Morado'} },
]

const limpiar = s => s.normalize('NFD').replace(/[\u0300-\u036f -]/g, '').toLowerCase()
export function buscar(categoria, texto, puesto = '') {
  const clave = limpiar(texto)
  return productos.filter(p =>
    (categoria === 'Todo' || p.categoria === categoria) && (!puesto || p.puesto === puesto) &&
    limpiar([p.puesto, p.nombre, p.categoria, p.nota, ...Object.values(p.datos)].join(' ')).includes(clave))
}

export const total = bolsa => [...bolsa].reduce((suma, p) => suma + p.precio, 0)
