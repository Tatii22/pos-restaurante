package com.pos.entity;

/**
 * Solo para ventas de mesero: PENDIENTE hasta que la caja confirma que recibió
 * el efectivo y/o verificó la transferencia; luego ENTREGADO.
 */
public enum EstadoEntregaCaja {
    PENDIENTE,
    ENTREGADO
}
