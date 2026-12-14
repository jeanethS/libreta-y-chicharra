const MAX = 20, UMBRAL = 40

// Fondo = mediana por canal del borde de la foto (supone fondo uniforme).
// Pieza = componente conexa (4 vecinos) de píxeles que contrastan con ese fondo.
// Devuelve centroides [x,y] enteros 0..10000 en orden visual: franjas de 10% de alto, luego izquierda a derecha.
export function detectar(foto) {
  const { width: w, height: h, data } = foto ?? {}
  if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && data?.length >= 4 * w * h)) return []
  const borde = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x += y && y < h - 1 ? w - 1 || 1 : 1) borde.push(4 * (y * w + x))
  const fondo = [0, 1, 2].map(c => borde.map(i => data[i + c]).sort((a, b) => a - b)[borde.length >> 1])
  const lejos = p => {
    const i = 4 * p
    return Math.max(Math.abs(data[i] - fondo[0]), Math.abs(data[i + 1] - fondo[1]), Math.abs(data[i + 2] - fondo[2])) > UMBRAL
  }
  const visto = new Uint8Array(w * h), pila = new Int32Array(w * h)
  const minimo = Math.max(8, w * h * 4e-4), piezas = []
  for (let inicio = 0; inicio < w * h; inicio++) {
    if (visto[inicio] || !lejos(inicio)) continue
    let tope = 0, n = 0, sx = 0, sy = 0
    pila[tope++] = inicio
    visto[inicio] = 1
    while (tope) {
      const p = pila[--tope], x = p % w, y = (p - x) / w
      n++; sx += x; sy += y
      for (const [ok, q] of [[x > 0, p - 1], [x < w - 1, p + 1], [y > 0, p - w], [y < h - 1, p + w]])
        if (ok && !visto[q] && lejos(q)) { visto[q] = 1; pila[tope++] = q }
    }
    // Una "pieza" de más de la mitad de la foto es fondo mal estimado, no mercancía.
    if (n >= minimo && n <= w * h / 2)
      piezas.push({ n, x: Math.round((sx / n + .5) / w * 1e4), y: Math.round((sy / n + .5) / h * 1e4) })
  }
  return piezas
    .sort((a, b) => b.n - a.n || a.y - b.y || a.x - b.x)
    .slice(0, MAX)
    .sort((a, b) => Math.floor(a.y / 1000) - Math.floor(b.y / 1000) || a.x - b.x || a.y - b.y)
    .map(({ x, y }) => [x, y])
}
