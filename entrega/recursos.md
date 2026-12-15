# Recursos para grabar la demo y presentar el bazar

Descarga el [laboratorio](laboratorio.zip), descomprímelo y abre `Laboratorio.html` en un navegador. El plano, la vista en 3D y las búsquedas funcionan sin conexión. Solo hace falta internet para abrir las referencias. La tienda y el bot funcionan por separado.

## Elegir una toma

| Objetivo | Qué se ve | Referencia |
|---|---|---|
| Abrir el video del hackatón | Dos compradoras quieren la última pieza. Usa la [entrada de 7.6 segundos](entrada.mp4) con el rótulo de simulación. | [Storyreel](https://github.com/TaitoUnited/storyreel) para separar la historia en acciones comprobables. |
| Enseñar el pedido | La vendedora aparta una pieza ficticia y se ve el cambio de disponibilidad en el catálogo. | [Product Walkthrough Video](https://github.com/lgarbayo/product-walkthrough-video) para preparar una grabación del navegador. |
| Mostrar el resultado | Se lee el mismo folio antes y después del pago. Oculta teléfonos, códigos, datos bancarios y cualquier QR reutilizable. | [Demo Studio](https://github.com/AlexAnsart/demo-studio) para planear acercamientos y subtítulos. |
| Presentar el producto en una página | La compradora revisa una pieza desde varios ángulos. Usa fotos propias y conserva el detalle real del producto. | [ReadmeZoom](https://github.com/suzhiboy/readmezoom) para explicar la pantalla a partir de capturas anonimizadas. |

Para el [video de entrega](../docs/video.md), conserva la grabación del cobro generado por el proyecto y su reacción al resultado. El [ensayo con dinero](../docs/pruebas.md#cobro-humano) lo realiza una persona del equipo. Mantén la autorización y el pago fuera de cualquier automatización de grabación.

## Buscar ejemplos

En **Explorar Astra** elige el material que necesitas. Las fichas enlazan a proyectos externos. Comprueba qué licencia tiene cada recurso antes de incorporar código, imágenes o tipografías. Algunas herramientas de narración requieren servicios externos.

- **4 repos para grabar** reúne las referencias de la tabla.
- **11 repos de diseño** incluye [Explainer Video](https://github.com/doorlessai/explainer-video), [UI Layouts](https://github.com/ui-layouts/uilayouts), [SmoothUI](https://github.com/educlopez/smoothui), [Canvas UI](https://github.com/DavidHDev/canvas-ui), [Motion Skills](https://github.com/iart-ai/motion-skills), [Scroll Craft](https://github.com/nateherkai/scroll-craft), [Animate](https://github.com/cth9191/animate), [Maple Mono](https://github.com/subframe7536/maple-font), [Mona Sans](https://github.com/github/mona-sans), [Departure Mono](https://github.com/rektdeckard/departure-mono) y [Spectral.js](https://github.com/rvanwijnen/spectral.js).
- **12 repos de LiDAR y 3D** reúne herramientas para capturar espacios, productos y cajas. Para comparar distribuciones elige **Dos puestos** y **Levantar en 3D**. La habitación procede del [plano de ejemplo de OpenPlan3D](https://github.com/laanlabs/openPlan3D/blob/b8fb715f5976a8fe76e272317c3152f3ac98a9ee/static/test-roomplan.json). Las mesas y sus productos son ilustrativos.
- **Con prompt**, **Con demo**, **Con guía** y **Con enlace de código** filtran las etiquetas del [catálogo de Flowith](https://github.com/flowith-ai/awesome-gpt-6.3-astra/tree/1dd424d66cb6e52defe51ad000e5717389ca0492/data). Esta copia incluye 2,896 casos y 46 recursos. Un enlace de código puede llevar a una herramienta utilizada en el ejemplo.

## Elegir una captura

| Prueba | Proyectos |
|---|---|
| Pasar de un plano a un recorrido del local | [3D Model Anything](https://github.com/wesbos/3d-model-anything), [OpenPlan3D](https://github.com/laanlabs/openPlan3D), [Afterfield](https://github.com/Sixxxb/Afterfield) |
| Crear una vista de producto y estimar el tamaño del empaque | [USDZScanner](https://github.com/alfianlosari/USDZScanner), [ObjectScanner](https://github.com/burakSahinkaya/ObjectScanner), [DepthKit](https://github.com/KanaxNguyen/DepthKit) |
| Reconocer objetos y anotar dónde están | [Boxer3D](https://github.com/Barath19/Boxer3D), [RoomObjectReplicator](https://github.com/jmousseau/RoomObjectReplicator), [LiDAR Scanner](https://github.com/Dominik-Hagmann/lidar-scanner-ios) |
| Usar la profundidad para controlar sonido o efectos en vivo | [Apple LiDAR Stream](https://github.com/kentaroy47/apple-lidar-stream), [Project Daredevil](https://github.com/MIT-Assistive-Technology/Project-Daredevil), [Reality Synthesizer](https://github.com/robomex/Reality-Synthesizer) |

Para escanear un producto, prueba primero con tela o cerámica mate. [Apple explica](https://developer.apple.com/videos/play/wwdc2021/10076/) por qué las zonas transparentes o muy brillantes pierden detalle. Para un cuarzo conviene conservar las fotografías originales.
