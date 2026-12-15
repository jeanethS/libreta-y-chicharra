# Probar WhatsApp en Pop!_OS

El bot de Libreta y Chicharra acepta una línea conectada a Kapso o el sandbox.
Solo responde al dueño. Los mensajes llevan la leyenda «Ensayo sin cobros».
El registro y los límites quedan en `data/ensayo-kapso/` dentro del directorio
de trabajo de cada modalidad. El ensayo no se conecta a pey, WooCommerce ni
a los modelos de voz o imagen.

## Preparar

Usa Python 3.12 y una sesión de Doppler con acceso al proyecto. La unidad
`scripts/chicharra-kapso.service` inyecta solo el proveedor, las tres variables
de Kapso y el WhatsApp del dueño. Configura `WHATSAPP_PROVIDER=kapso`.

Desde el checkout, prueba sin acceder a servicios externos.

```sh
python3 -SB -m unittest discover -s tests -p 'test_*kapso.py'
```

Copia el paquete `chicharra/` en `~/.local/share/libreta-y-chicharra/ensayo/`
y la unidad en `~/.config/systemd/user/`. Revisa que el puerto local 18787 esté
libre. Para usar el sandbox, conserva la unidad base. Para la línea del puesto,
aplica la configuración siguiente antes de arrancar.

## Usar la línea del puesto

En Kapso, elige el número conectado y verificado. Prepara su webhook inactivo
con una firma propia. Guarda solo `KAPSO_PHONE_NUMBER_ID` y
`KAPSO_WEBHOOK_SECRET` en `~/.config/libreta-y-chicharra/linea-demo.env`
con permisos 600. Cada variable ocupa una línea con el formato `NOMBRE=valor`.
El identificador es el del número en la plataforma, no el teléfono visible.
La clave de API, el proveedor y el WhatsApp del dueño siguen en Doppler.

Desde el checkout instala la configuración de la línea. Usa un directorio
separado para conservar los datos del sandbox.

```sh
install -d -m 700 ~/.local/share/libreta-y-chicharra/linea-demo
install -d -m 700 ~/.config/systemd/user/chicharra-kapso.service.d
install -m 600 scripts/linea-demo.conf ~/.config/systemd/user/chicharra-kapso.service.d/
```

## Arrancar el receptor

```sh
systemctl --user daemon-reload
systemctl --user enable --now chicharra-kapso.service
```

Si la unidad ya estaba activa, usa `systemctl --user restart chicharra-kapso.service`
después de recargar la configuración.

## Publicar temporalmente para la demo

Con `cloudflared` instalado en `~/.local/bin`, usa una unidad temporal con un
directorio separado para que no lea la configuración de otros túneles del usuario.
Comprueba antes que no exista una configuración global de Cloudflare.

```sh
aislado="$HOME/.local/share/libreta-y-chicharra/tunel-demo"
install -d -m 700 "$aislado"
systemd-run --user --collect --unit=chicharra-kapso-tunel.service \
  --property="WorkingDirectory=$aislado" --property=NoNewPrivileges=yes \
  --property=UMask=0077 --property=Restart=no \
  /usr/bin/env -i "HOME=$aislado" PATH=/usr/bin:/bin \
  "$HOME/.local/bin/cloudflared" tunnel --no-autoupdate \
  --metrics 127.0.0.1:0 --url http://127.0.0.1:18787
journalctl --user -u chicharra-kapso-tunel.service -b -n 25 --no-pager
```

Busca en el registro la URL HTTPS de esta ejecución en `trycloudflare.com`.
El túnel dura solo mientras corre el proceso. Si reinicias Pop o el túnel,
comprueba la URL nueva y actualiza el webhook antes de volver a probar.

## Conectar y comprobar

Desde otra red, comprueba que un POST sin firma a `/webhooks/whatsapp` devuelva
401 y que GET a `/health` y POST a `/webhooks/pey` devuelvan 404. Conserva en
privado la URL anterior del webhook. En Kapso, usa la URL HTTPS del túnel con
ruta `/webhooks/whatsapp` para el número elegido. Suscríbelo solo a
`whatsapp.message.received` en formato Kapso v2, sin agrupación. Pausa el
webhook de la modalidad anterior antes de activar el nuevo.

Con el equipo encendido y conectado, escribe `ayuda` desde el WhatsApp autorizado.
Comprueba que llegue una sola respuesta y prueba `apartados`. Si se suspende el
equipo, el bot deja de recibir mensajes hasta que despierte.

Para volver al sandbox, pausa el webhook de la línea y mueve `linea-demo.conf`
fuera de `chicharra-kapso.service.d/`. Recarga la configuración y reinicia la
unidad. Comprueba la URL del túnel y reactiva solo el webhook del sandbox.

## Retirar

Desactiva el webhook de prueba en Kapso antes de retirar el receptor o cambia su
URL a un destino activo y autorizado. Conserva los datos del ensayo.

```sh
systemctl --user stop chicharra-kapso-tunel.service
systemctl --user disable --now chicharra-kapso.service
```
