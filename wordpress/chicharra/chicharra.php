<?php
/**
 * Plugin Name: Chicharra para bazares
 * Description: Catálogo social y pedidos de WooCommerce con confirmación CoDi.
 * Version: 1.0.0
 * Requires PHP: 8.1
 * Requires Plugins: woocommerce
 */
namespace Chicharra;
defined('ABSPATH') || exit;

add_action('before_woocommerce_init', static function () {
    if (class_exists(\Automattic\WooCommerce\Utilities\FeaturesUtil::class)) {
        \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility(
            'custom_order_tables', __FILE__, true
        );
    }
});

add_action('admin_init', static function () {
    register_setting('reading', 'chicharra_catalogo_url', ['sanitize_callback' => static function ($url) {
        if (!$url) {
            return '';
        }
        if (!is_string($url) || !str_starts_with($url, 'https://') || !wp_http_validate_url($url)) {
            add_settings_error('chicharra_catalogo_url', 'url', 'Usa la URL pública HTTPS de CatalogoUrl.');
            return get_option('chicharra_catalogo_url', '');
        }
        return $url;
    }]);
    add_settings_field('chicharra_catalogo_url', 'Chicharra · CatalogoUrl', static function () {
        printf('<input type="url" class="regular-text" name="chicharra_catalogo_url" id="chicharra_catalogo_url" value="%s">',
            esc_attr(get_option('chicharra_catalogo_url', '')));
    }, 'reading', 'default', ['label_for' => 'chicharra_catalogo_url']);
});

add_action('template_redirect', static function () {
    if (is_singular() && has_shortcode(get_post_field('post_content'), 'chicharra_catalogo')) {
        nocache_headers();
    }
});

add_shortcode('chicharra_catalogo', __NAMESPACE__ . '\\catalogo');

function catalogo(): string {
    $error = '<p role="status">Disponibilidad por confirmar. Vuelve a consultar en unos minutos.</p>';
    $url = get_option('chicharra_catalogo_url', '');
    if (!str_starts_with($url, 'https://')) {
        return $error;
    }
    $r = wp_safe_remote_get($url, ['timeout' => 5, 'redirection' => 0, 'limit_response_size' => 1048576]);
    if (is_wp_error($r) || wp_remote_retrieve_response_code($r) !== 200) {
        return $error;
    }
    $datos = json_decode(wp_remote_retrieve_body($r), true);
    $piezas = $datos['piezas'] ?? null;
    if (!is_array($piezas) || !array_is_list($piezas)) {
        return $error;
    }
    if (!$piezas) {
        return '<p>Catálogo sin piezas por ahora.</p>';
    }
    $estados = ['disponible' => 'Disponible', 'apartada' => 'Apartada',
                'vendida' => 'Vendida', 'revision' => 'En revisión'];
    $tarjetas = [];
    foreach ($piezas as $p) {
        $id = $p['id'] ?? null;
        $estado = $p['estado'] ?? null;
        $precio = $p['precio_centavos'] ?? null;
        if (!is_string($id) || !trim($id) || isset($tarjetas[$id]) ||
            !is_string($p['nombre'] ?? null) || !trim($p['nombre']) ||
            !is_int($precio) || $precio < 1 || !is_string($estado) || !isset($estados[$estado])) {
            return $error;
        }
        $foto = $p['imagen_url'] ?? '';
        $imagen = is_string($foto) && str_starts_with($foto, 'https://') && wp_http_validate_url($foto)
            ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' . esc_url($foto) . '">'
            : '<b aria-hidden="true">' . esc_html(wp_html_excerpt($p['nombre'], 1)) . '</b>';
        $tarjetas[$id] = sprintf(
            '<li><div>%s<span class="ch-%s">%s</span></div><small>%s</small><strong>%s</strong><em>$%s MXN</em></li>',
            $imagen, $estado, $estados[$estado], esc_html($id), esc_html($p['nombre']),
            number_format(intdiv($precio, 100)) . '.' . sprintf('%02d', $precio % 100)
        );
    }
    wp_enqueue_style('chicharra-bazar', plugins_url('catalogo.css', __FILE__), [], '1.0.0');
    return '<ul class="ch-bazar" aria-label="Piezas del bazar">' . implode('', $tarjetas) . '</ul>';
}

register_activation_hook(__FILE__, static function () {
    add_role('chicharra_sync', 'Sincronización Chicharra', ['chicharra_sync' => true]);
});
require_once __DIR__ . '/pedidos.php';
