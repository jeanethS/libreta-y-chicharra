<?php
defined('ABSPATH') || exit;

function comprobar($valor, $caso) {
    if (!$valor) {
        throw new RuntimeException($caso);
    }
}
