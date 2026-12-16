# Captura local del puesto

Abre Chicharra.swiftpm con Xcode y el SDK de iOS 17 o posterior. Elige tu equipo de firma y un identificador disponible. Ejecuta en un iPhone o iPad con LiDAR compatible con reconstrucción de mallas. El simulador no captura profundidad.

1. Despeja la mesa y evita personas o espacios privados. Pulsa Iniciar LiDAR y autoriza la cámara.
2. Rodea el puesto despacio. Pulsa Detener y revisar. Si aparecen superficies ajenas, descarta y repite.
3. Guarda el OBJ en Archivos. Usa almacenamiento local para evitar sincronizar el entorno.
4. Abre /piloto/lidar.html y elige el OBJ. Revisa la escala en metros. La malla contiene el entorno y carece de texturas. Los puntos de la cámara indican rasgos visuales, no la cobertura de la malla.

Para probar el visor sin teléfono usa mesa-ejemplo.obj. Es geometría sintética. Para comprobar el exportador desde esta carpeta ejecuta:

```sh
swiftc probar.swift Chicharra.swiftpm/Malla.swift -o /tmp/probar-malla
/tmp/probar-malla /tmp/dos-triangulos.obj
```

Quedan pendientes la compilación con el SDK de iOS y una prueba física de permisos, captura y exportación.
