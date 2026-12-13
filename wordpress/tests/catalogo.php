<?php
defined('ABSPATH') || exit;

require_once __DIR__ . '/comprobar.php';
comprobar(shortcode_exists('chicharra_catalogo'), 'Falta el shortcode');
$catalogo = fn() => do_shortcode('[chicharra_catalogo]');
comprobar(str_contains($catalogo(), 'por confirmar'), 'Sin URL');
update_option('chicharra_catalogo_url', 'https://example.org/catalogo');
$pieza = ['id' => 'P1', 'nombre' => 'Blusa <script>alert(1)</script>',
          'precio_centavos' => 15050, 'estado' => 'disponible', 'alias' => 'DatoPrivado',
          'imagen_url' => 'https://example.org/blusa.jpg'];
$respuesta = ['piezas' => [$pieza]];
$codigo = 200;
add_filter('pre_http_request', function ($pre, $args, $url) use (&$respuesta, &$codigo) {
    comprobar($url === 'https://example.org/catalogo' && !$args['redirection'], 'URL inesperada');
    return $respuesta === null ? new WP_Error('sin_red') :
        ['response' => ['code' => $codigo], 'body' => wp_json_encode($respuesta)];
}, 10, 3);
$html = $catalogo();
foreach (['Disponible', '150.50', 'blusa.jpg', 'Blusa'] as $dato) {
    comprobar(str_contains($html, $dato), "Falta $dato");
}
foreach (['DatoPrivado', '<script>', 'add-to-cart'] as $dato) {
    comprobar(!str_contains($html, $dato), "Expuso $dato");
}
foreach (['apartada' => 'Apartada', 'vendida' => 'Vendida', 'revision' => 'En revisión'] as $estado => $etiqueta) {
    $respuesta['piezas'][0]['estado'] = $estado;
    comprobar(str_contains($catalogo(), $etiqueta), "Estado $estado");
}
$respuesta['piezas'][0]['estado'] = 'otro';
comprobar(str_contains($catalogo(), 'por confirmar'), 'Estado desconocido');
$respuesta = ['piezas' => []];
comprobar(str_contains($catalogo(), 'sin piezas'), 'Vacío');
$respuesta = ['piezas' => [$pieza, ['id' => 'P2', 'estado' => 'disponible']]];
comprobar(!str_contains($catalogo(), 'Disponible'), 'Pieza incompleta');
$codigo = 500;
$respuesta = ['piezas' => [$pieza]];
comprobar(!str_contains($catalogo(), 'Disponible'), 'Error 500');
$respuesta = null;
$html = $catalogo();
comprobar(str_contains($html, 'por confirmar') && !str_contains($html, 'Disponible'), 'Caída de AWS');
