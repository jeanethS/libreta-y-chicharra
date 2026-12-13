<?php
namespace Chicharra;
defined('ABSPATH') || exit;

add_action('rest_api_init', static function () {
    foreach (['pedidos', 'pagos'] as $ruta) {
        register_rest_route('chicharra/v1', '/' . $ruta, [
            'methods' => 'POST',
            'permission_callback' => static fn() => current_user_can('chicharra_sync')
                ?: new \WP_Error('prohibido', 'Acceso restringido.', ['status' => 403]),
            'callback' => static fn($req) => sincronizar($req->get_json_params(), $ruta === 'pagos'),
        ]);
    }
});

// La clave única de options decide la carrera. add_option puede sobrescribir otro valor.
function reservar(string $clave, string $valor): bool {
    global $wpdb;
    return 1 === $wpdb->query($wpdb->prepare(
        "INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %s, 'no')",
        $clave, $valor
    ));
}

function referencia(string $clave): ?string {
    global $wpdb;
    return $wpdb->get_var($wpdb->prepare(
        "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $clave
    ));
}

function sincronizar($datos, bool $pago) {
    $invalido = new \WP_Error('invalido', 'Revisa la bolsita.', ['status' => 400]);
    $conflicto = new \WP_Error('conflicto', 'Revisar pedido antes de continuar.', ['status' => 409]);
    $bolsa = $datos['bolsa'] ?? null;
    $piezas = $datos['piezas'] ?? null;
    $tx = $datos['transaccion'] ?? null;
    if (!is_string($bolsa) || !preg_match('/^[a-zA-Z0-9_.:-]{1,200}$/D', $bolsa)
        || !is_array($piezas) || !array_is_list($piezas) || !$piezas || count($piezas) > 100
        || ($pago && (!is_string($tx) || !preg_match('/^[a-zA-Z0-9_-]{1,100}$/D', $tx)))) {
        return $invalido;
    }
    $lineas = [];
    foreach ($piezas as $p) {
        $id = $p['id'] ?? null;
        $nombre = $p['nombre'] ?? null;
        $precio = $p['precio_centavos'] ?? null;
        if (!is_string($id) || !trim($id) || strlen($id) > 200 || isset($lineas[$id])
            || !is_string($nombre) || !trim($nombre) || strlen($nombre) > 200
            || sanitize_text_field($nombre) !== $nombre || sanitize_text_field($id) !== $id
            || !is_int($precio) || $precio < 1 || $precio > 100000000) {
            return $invalido;
        }
        $lineas[$id] = [$nombre, $precio];
    }
    if (!function_exists('wc_get_order') || wc_get_price_decimals() !== 2) {
        return $conflicto;
    }
    ksort($lineas, SORT_STRING);
    $clave = 'ch_bolsa_' . hash('sha256', $bolsa);
    // Solo un proceso puede crear o conciliar esta bolsita. Un corte exige revisión.
    global $wpdb;
    if (!reservar($clave . '_lock', (string) time())) {
        return $conflicto;
    }
    try {
        $id = referencia($clave);
        if (!$id) {
            if ($pago || !reservar($clave, 'creando')) {
                return $conflicto;
            }
            $orden = new \WC_Order();
            $orden->set_created_via('chicharra');
            $orden->set_currency('MXN');
            $orden->set_payment_method('chicharra_codi');
            $orden->set_payment_method_title('CoDi por Chicharra');
            $orden->update_meta_data('_ch_bolsa', $bolsa);
            foreach ($lineas as $pieza => [$nombre, $precio]) {
                $item = new \WC_Order_Item_Product();
                $item->set_name($nombre);
                $item->add_meta_data('_ch_pieza', (string) $pieza);
                $item->set_subtotal(wc_format_decimal($precio / 100, 2));
                $item->set_total($item->get_subtotal());
                $orden->add_item($item);
            }
            $orden->set_status('on-hold');
            $orden->calculate_totals(false);
            $id = $orden->save();
            if (!$id || !$wpdb->update($wpdb->options, ['option_value' => $id],
                    ['option_name' => $clave, 'option_value' => 'creando'])) {
                return $conflicto;
            }
        }
        if (!is_numeric($id)) {
            return $conflicto;
        }
        $orden = wc_get_order($id);
        if (!$orden || $orden->get_meta('_ch_bolsa') !== $bolsa || $orden->get_currency() !== 'MXN'
            || $orden->get_payment_method() !== 'chicharra_codi' || count($orden->get_items()) !== count($lineas)) {
            return $conflicto;
        }
        $actual = [];
        foreach ($orden->get_items() as $item) {
            if ($item->get_quantity() !== 1) {
                return $conflicto;
            }
            $actual[$item->get_meta('_ch_pieza')] = [$item->get_name(), (int) round($item->get_total() * 100)];
        }
        ksort($actual, SORT_STRING);
        if ($actual !== $lineas || (int) round($orden->get_total() * 100) !== array_sum(array_column($lineas, 1))) {
            return $conflicto;
        }
        if ($orden->is_paid()) {
            if (!$orden->get_transaction_id() || ($pago && $orden->get_transaction_id() !== $tx)) {
                return $conflicto;
            }
        } elseif (!$orden->has_status('on-hold') || $orden->get_transaction_id()) {
            return $conflicto;
        } elseif ($pago) {
            $ref = 'ch_pago_' . hash('sha256', $tx);
            if (!reservar($ref, $bolsa) && referencia($ref) !== $bolsa) {
                return $conflicto;
            }
            if (!$orden->payment_complete($tx) || !$orden->is_paid()) {
                return $conflicto;
            }
        }
        return ['pedido_id' => (int) $id, 'estado' => $orden->is_paid() ? 'pagado' : 'pendiente'];
    } finally {
        $wpdb->delete($wpdb->options, ['option_name' => $clave . '_lock']);
    }
}
