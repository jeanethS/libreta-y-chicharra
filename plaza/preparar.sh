#!/bin/sh
# Ejecutar desde plaza con la carpeta de la demo original y un destino nuevo.
set -eu
origen=${1:?Falta la carpeta del catálogo original}
destino=${2:?Falta el directorio nuevo}
mkdir "$destino"
mkdir "$destino/demo"
for foto in F1.jpg F2.jpg F3.jpg portada.jpg catalogo.css; do
  cp "$origen/$foto" "$destino/"
  cp "$origen/$foto" "$destino/demo/"
done
cp "$origen/demo.mp4" "$origen/bolsita.mp4" "$destino/"
sed 's|demo.mp4|/demo.mp4|g;s|</style>|</style><link rel="stylesheet" href="/publica/tema.css"><link rel="stylesheet" href="/publica/menu.css"><script type="module" src="/publica/menu.mjs"></script><body class="utilidad archivo"><header class="cabecera"><a href="/publica/estudio.html">Tienda</a><a href="/" class="marca">Chicharra</a><a href="/">Plaza</a></header>|' "$origen/index.html" > "$destino/demo/index.html"
cp index.html favicon.ico vercel.json "$destino/"
for carpeta in publica fila tarjetas entregas red piloto impacto; do
  mkdir "$destino/$carpeta"
  for archivo in "$carpeta"/*; do
    case "$archivo" in
      */test_*) continue ;;
      publica/fuentes)
        mkdir "$destino/publica/fuentes"
        for fuente in "$archivo"/*.woff2 "$archivo"/*-OFL.txt; do
          if [ -f "$fuente" ]; then cp "$fuente" "$destino/publica/fuentes/"; fi
        done ;;
      *.html|*.mjs|*.css|*.jpg|*.webp|*.svg) cp "$archivo" "$destino/$carpeta/" ;;
    esac
  done
done
npm ci --ignore-scripts --no-audit --no-fund
cp node_modules/qrcode-generator/dist/qrcode.mjs "$destino/piloto/"
cp node_modules/three/build/three.module.js node_modules/three/build/three.core.js "$destino/piloto/"
cp node_modules/three/LICENSE "$destino/piloto/three-LICENSE.txt"
sed "s|from 'three';|from './three.module.js';|" node_modules/three/examples/jsm/controls/OrbitControls.js > "$destino/piloto/orbita.mjs"
