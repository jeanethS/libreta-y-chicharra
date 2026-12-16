import { entrar } from './sesion.mjs'
import { compartir } from './enlaces.mjs'
import { agrupar } from './lealtad.mjs'

const solicitud = 'Hola, quiero abrir mi puesto en Plaza Chicharra. ¿Me ayudan a activar la venta con el correo de mi registro?'

export function mostrarVenta(guia, sesion, datos, mio) {
  const apartados = mio ? agrupar(datos.pedidos.filter(a=>a.puesto===mio.id &&
    ['solicitado','confirmado'].includes(a.estado))).length : 0
  const paso = !sesion || !datos?.vende ? 1 : !mio ? 2 : !mio.piezas.length ? 3 : 4
  const historial=paso===4 && datos.pedidos.some(a=>a.puesto===mio.id)
  if(!historial) delete guia.dataset.vista
  let titulo, texto, acciones = ''
  if (!sesion) {
    titulo = 'Abre tu puesto'
    texto = 'Para vender necesitas una invitación. Pídesela a quien te compartió Plaza. Si ya la tienes, regístrate con ese correo y usa una app como Google Authenticator para generar tus códigos.'
    acciones = '<button data-registro>Crear cuenta</button><button data-entrar>Ya tengo cuenta</button>'
  } else if (!datos) {
    titulo = 'Tu acceso de venta'
    texto = 'Para mostrar tu puesto necesitamos verificar tu acceso. Volvemos a intentarlo automáticamente.'
  } else if (!datos.vende) {
    titulo = 'Solicita una invitación'
    texto = 'Tu cuenta ya sirve para comprar. Para vender, manda la solicitud en privado a quien te compartió la beta e indica tu correo de registro.'
    acciones = '<button data-solicitud>Copiar solicitud</button><output role="status"></output>'
  } else if (!mio) {
    titulo = 'Ponle nombre a tu puesto'
    texto = 'Elige un punto público y un horario para las entregas. Podrás cambiarlos después.'
  } else if (!mio.piezas.length) {
    titulo = 'Publica tu primera pieza'
    texto = 'Agrega el nombre, precio y unidades. Cuando publiques, podrás compartir tu puesto en los grupos del bazar.'
  } else {
    titulo = mio.nombre
    texto = apartados ? 'Revisa las solicitudes y coordina las entregas.' :
      'Comparte el catálogo. Cuando alguien toque “Mío”, verás su solicitud aquí.'
    acciones = '<button data-resumen>Resumen</button><button data-inventario>Inventario</button>'+
      (historial ? `<button data-apartados>Ver apartados (${apartados})</button>` : '')+
      '<button data-compartir>Compartir mi puesto</button>'
  }
  guia.innerHTML = `${paso===1?'<img src="/publica/anillo-sol.webp" alt="">':''}<div class="pasoVenta">
    <div class="cabVenta"><small>${paso<4 ? 'PASO '+paso+' DE 3' : 'MI PUESTO'} · BETA</small>
    <a href="/">Volver a la plaza</a></div>
    <h1></h1><p>${texto}</p>
    ${paso===4 ? `<div class="inventario">
      <span><b>${mio.piezas.length}</b>Fichas</span>
      <span><b>${mio.piezas.reduce((total,p)=>total+p.disponibles,0)}</b>Unidades libres</span>
      <span><b>${apartados}</b>Apartados activos</span>
    </div>` : ''}
    ${acciones ? '<div class="accionesVenta">'+acciones+'</div>' : ''}
    <p class="notaVenta">Sin cobros en la beta. Puedes publicar y recibir apartados sin vincular tu banco.</p></div>`
  guia.querySelector('h1').textContent = titulo
  guia.onclick = async e => {
    const b = e.target.dataset
    if ('registro' in b || 'entrar' in b) return entrar('registro' in b)
    if ('compartir' in b) return compartir(mio)
    if ('resumen' in b) delete guia.dataset.vista
    if ('inventario' in b || 'apartados' in b) {
      guia.dataset.vista='inventario' in b ? 'inventario' : 'apartados'
      document.querySelector('inventario' in b ? '#lista .puesto>h2' : '#lista .apartados')?.focus()
    }
    if ('solicitud' in b) {
      const salida = guia.querySelector('output')
      try {
        await navigator.clipboard.writeText(solicitud)
        salida.textContent = 'Copiada. Pégala en tu conversación privada.'
      } catch {
        salida.textContent = solicitud
      }
    }
  }
}
