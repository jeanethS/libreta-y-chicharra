// Similitud visual heurística y local: color medio por celda (composición) más
// histograma global de color. No es IA ni reconocimiento de objetos.
const G = 4 // cuadrícula G x G
const N = G * G * 3 // valores de color por celda
const B = 3 // niveles por canal del histograma

const valida = (i) => i != null && Number.isInteger(i.width) && Number.isInteger(i.height) &&
  i.width > 0 && i.height > 0 && i.data != null && i.data.length >= i.width * i.height * 4

// Vector de N + B^3 valores en 0..1: medias por celda y fracción de píxeles por bin.
export function firma(imagen) {
  if (!valida(imagen)) return null
  const { width, height, data } = imagen
  const suma = new Float64Array(N), cuenta = new Float64Array(G * G), hist = new Float64Array(B ** 3)
  let total = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = (y * width + x) * 4
    if (data[p + 3] === 0) continue // transparente: no cuenta
    const c = Math.floor(y * G / height) * G + Math.floor(x * G / width)
    let bin = 0
    for (let k = 0; k < 3; k++) {
      const v = Number(data[p + k]) || 0
      suma[c * 3 + k] += v / 255
      bin = bin * B + Math.min(B - 1, Math.floor(v * B / 256))
    }
    cuenta[c]++; hist[bin]++; total++
  }
  const f = new Array(N + hist.length)
  for (let i = 0; i < N; i++) f[i] = cuenta[Math.floor(i / 3)] ? suma[i] / cuenta[Math.floor(i / 3)] : 0
  for (let i = 0; i < hist.length; i++) f[N + i] = total ? hist[i] / total : 0
  return f
}

// 0 = idénticas; menor es mejor. Infinity si alguna firma no es comparable.
export function distancia(a, b) {
  const ok = (f) => Array.isArray(f) && f.length === N + B ** 3 && f.every(Number.isFinite)
  if (!ok(a) || !ok(b)) return Infinity
  let celdas = 0, color = 0
  for (let i = 0; i < N; i++) celdas += Math.abs(a[i] - b[i])
  for (let i = N; i < a.length; i++) color += Math.abs(a[i] - b[i])
  return (celdas / N + color / 2) / 2
}
