<?php
defined('ABSPATH') || exit;

require_once __DIR__ . '/comprobar.php';

function enviar($ruta, $datos) {
    $req = new WP_REST_Request('POST', '/chicharra/v1/' . $ruta);
    $req->set_header('Content-Type', 'application/json');
    $req->set_body(wp_json_encode($datos));
    return rest_do_request($req);
}

$lote = ['bolsa' => 'B1', 'piezas' => [
    ['id' => 'F1 morado', 'nombre' => 'Cuarzo morado', 'precio_centavos' => 1],
]];
wp_set_current_user(0);
comprobar(enviar('pedidos', $lote)->get_status() === 403, 'Acceso público');
$uid = wp_insert_user(['user_login' => 'prueba', 'role' => 'chicharra_sync',
                       'user_pass' => wp_generate_password()]);
wp_set_current_user($uid);
comprobar(enviar('pagos', $lote + ['transaccion' => 'T1'])->get_status() === 409, 'Pago sin pedido');
$res = enviar('pedidos', $lote)->get_data();
comprobar($res['estado'] === 'pendiente', 'Estado inicial');
comprobar(enviar('pedidos', $lote)->get_data() === $res, 'Duplicó el pedido');
$pedido = wc_get_order($res['pedido_id']);
comprobar($pedido->get_currency() === 'MXN' && $pedido->get_total() === '0.01', 'Total exacto MXN');
comprobar(!$pedido->needs_payment(), 'Checkout paralelo');
$otro = $lote;
$otro['piezas'][0]['precio_centavos'] = 2;
comprobar(enviar('pedidos', $otro)->get_status() === 409, 'Cambio de precio');
comprobar(enviar('pagos', $otro + ['transaccion' => 'T1'])->get_status() === 409, 'Monto incorrecto');
$mas = $lote;
$mas['piezas'][] = ['id' => 'F2 verde', 'nombre' => 'Cuarzo verde', 'precio_centavos' => 1];
$cambio = $lote;
$cambio['piezas'][0]['id'] = 'F2 verde';
foreach (['Pieza extra' => $mas, 'Otra pieza' => $cambio] as $caso => $bolsa) {
    comprobar(enviar('pedidos', $bolsa)->get_status() === 409, $caso);
    comprobar(enviar('pagos', $bolsa + ['transaccion' => 'T1'])->get_status() === 409, "$caso en pago");
}
$ids = wc_get_orders(['limit' => -1, 'return' => 'ids', 'status' => 'any']);
comprobar($ids === [$res['pedido_id']] && !wc_get_order($res['pedido_id'])->is_paid(), 'Un solo pedido sin pagar');
$otro['piezas'][0]['precio_centavos'] = -1;
comprobar(enviar('pedidos', $otro)->get_status() === 400, 'Negativo');
$pago = $lote + ['transaccion' => 'T1'];
foreach ([1, 2] as $intento) {
    comprobar(enviar('pagos', $pago)->get_data()['estado'] === 'pagado', 'Pago y reentrega');
}
$pedido = wc_get_order($res['pedido_id']);
comprobar($pedido->is_paid() && $pedido->get_transaction_id() === 'T1', 'Conciliación');
comprobar(enviar('pagos', $lote + ['transaccion'=>'T2'])->get_status() === 409, 'Otro pago');
$pago['bolsa'] = $lote['bolsa'] = 'B2';
$segundo = enviar('pedidos', $lote)->get_data();
comprobar(enviar('pagos', $pago)->get_status() === 409, 'Transacción reutilizada');
$pedido = wc_get_order($segundo['pedido_id']);
$pedido->update_status('cancelled');
comprobar(enviar('pagos', $lote + ['transaccion'=>'T3'])->get_status() === 409, 'Pago tardío');
comprobar(Chicharra\reservar('ch_test_pago', 'B1'), 'Primera reserva');
comprobar(!Chicharra\reservar('ch_test_pago', 'B2'), 'Segunda reserva');
comprobar(Chicharra\referencia('ch_test_pago') === 'B1', 'Cambió la referencia');
Chicharra\reservar('ch_bolsa_' . hash('sha256', 'B3') . '_lock', '1');
$lote['bolsa'] = 'B3';
comprobar(enviar('pedidos', $lote)->get_status() === 409, 'Pedido en curso');
