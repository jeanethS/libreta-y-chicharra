import { patron } from './enlaces.mjs'
const dominio = 'https://plaza-chicharra-890192513085.auth.us-east-2.amazoncognito.com'
const client_id = '17dvhcsql41bja7rhoc50grf9'
export const api = 'https://ywd58wdnwk.execute-api.us-east-2.amazonaws.com/plaza'
export const retorno = origen => origen==='https://plaza.d1f5xx56p4e02g.amplifyapp.com'
  ? origen+'/' : 'https://bazar-chicharra.vercel.app/'
const inicio = retorno(globalThis.location?.origin)
const base64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const azar = () => base64(crypto.getRandomValues(new Uint8Array(32)))
export const desafio = async valor => base64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(valor)))

export function validar(t, state, token) {
  if (!t || !state || state !== t.state || Date.now()-t.instante > 900000) throw Error('Acceso vencido. Intenta de nuevo.')
  const claims = JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')))
  if (!t.nonce || claims.nonce !== t.nonce || !(claims.exp*1000 > Date.now())) throw Error('Acceso no válido.')
  return true
}

export async function entrar(registro=false) {
  const t = {state:azar(), nonce:azar(), code_verifier:azar(), instante:Date.now(), retorno:location.hash==='#vender' ? '/#vender' : location.pathname}
  sessionStorage.setItem('intento', JSON.stringify(t))
  const datos = new URLSearchParams({client_id, redirect_uri:inicio, response_type:'code', scope:'openid email',
    state:t.state, nonce:t.nonce, code_challenge_method:'S256', code_challenge:await desafio(t.code_verifier)})
  location.assign(dominio+(registro?'/signup?':'/oauth2/authorize?')+datos)
}

export async function sesion() {
  const q = new URLSearchParams(location.search)
  if (q.has('error') || q.has('code')) {
    history.replaceState({},'', '/')
    const t = JSON.parse(sessionStorage.getItem('intento'))
    sessionStorage.removeItem('intento')
    if (q.has('error') || !t || !t.state || t.state!==q.get('state')) throw Error('No se pudo iniciar sesión.')
    const r = await fetch(dominio+'/oauth2/token',{method:'POST',body:new URLSearchParams({
      client_id, redirect_uri:inicio, grant_type:'authorization_code', code:q.get('code'),code_verifier:t.code_verifier})})
    if (!r.ok) throw Error('Vuelve a entrar para renovar tu sesión.')
    const {id_token} = await r.json()
    validar(t, q.get('state'),id_token)
    sessionStorage.setItem('sesion',id_token)
    if (patron.test(t.retorno) || t.retorno==='/bolsita/' || t.retorno==='/#vender') history.replaceState({},'',t.retorno)
  }
  return sessionStorage.getItem('sesion')
}

export function salir() {
  sessionStorage.removeItem('sesion')
  location.replace(dominio+'/logout?'+new URLSearchParams({client_id,logout_uri:inicio}))
}
