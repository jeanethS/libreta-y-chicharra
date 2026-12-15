# Probar WhatsApp en Pop!_OS

Este ensayo usa el bot de Libreta y Chicharra y un sandbox de Kapso. Solo responde
al dueño. Los mensajes llevan la leyenda «Ensayo sin cobros». El registro de
prueba y los límites quedan en `data/ensayo-kapso/`, separados del registro
habitual. No se conecta a pey, WooCommerce ni a los modelos de voz o imagen.

## Preparar

Usa Python 3.12 y una sesión de Doppler con acceso al proyecto. La unidad
`scripts/chicharra-kapso.service` inyecta solo el proveedor, las tres variables
de Kapso y el WhatsApp del dueño. Configura `WHATSAPP_PROVIDER=kapso`.

Desde el checkout, prueba sin acceder a servicios externos.

```sh
python3 -SB -m unittest discover -s tests -p 'test_*kapso.py'
```

Copia el paquete `chicharra/` en `~/.local/share/libreta-y-chicharra/ensayo/`
y la unidad en `~/.config/systemd/user/`. Revisa primero que estén disponibles
el puerto local 18787 y el puerto HTTPS 10000 de Funnel.

```sh
systemctl --user daemon-reload
systemctl --user enable --now chicharra-kapso.service
tailscale funnel --bg --https=10000 http://127.0.0.1:18787
```

## Conectar y comprobar

Desde otra red, comprueba que un POST sin firma a `/webhooks/whatsapp` devuelva
401 y que GET a `/health` y POST a `/webhooks/pey` devuelvan 404. Conserva en
privado la URL anterior del webhook. En el sandbox de Kapso, actualiza únicamente
la URL al HTTPS de Funnel con puerto 10000 y ruta `/webhooks/whatsapp`. El evento
es `whatsapp.message.received` en formato Kapso v2, sin agrupación.

Con el equipo encendido y conectado, escribe `ayuda` desde el WhatsApp autorizado.
Comprueba que llegue una sola respuesta y prueba `apartados`. Si se suspende el
equipo, el bot deja de recibir mensajes hasta que despierte.

## Retirar

Restaura la URL anterior en Kapso antes de retirar el receptor. Conserva los datos
del ensayo. Estos comandos solo retiran el puerto y la unidad del ensayo.

```sh
tailscale funnel --https=10000 off
systemctl --user disable --now chicharra-kapso.service
```
