// Concilia un formulario abierto con la versión nueva del servidor.
// base: valores con que se pintó; servidor: valores nuevos; campos: lo que hay escrito.
export function conciliar(base, servidor, campos) {
  const valores = {}, choques = []
  for (const k of Object.keys(servidor)) {
    if (campos[k] === base[k]) valores[k] = servidor[k]
    else {
      valores[k] = campos[k]
      if (servidor[k] !== base[k] && servidor[k] !== campos[k]) choques.push(k)
    }
  }
  return {valores, choques}
}

// La misma acción repetida tras un corte lleva el mismo identificador: el servidor no la aplica dos veces.
export function solicitar(cambio, pendiente, nuevo = () => crypto.randomUUID()) {
  const clave = JSON.stringify({...cambio, version:undefined})
  const actual = pendiente?.clave === clave ? pendiente : {clave, solicitud: nuevo(), version:cambio.version}
  return {cuerpo: {...cambio, version:actual.version, solicitud: actual.solicitud}, pendiente: actual}
}
