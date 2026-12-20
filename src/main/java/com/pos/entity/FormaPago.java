package com.pos.entity;

public enum FormaPago {
    EFECTIVO,
    TRANSFERENCIA,
    /** Pago con efectivo y transferencia (ambos > 0). */
    MIXTO,
    /** Venta entregada sin cobro inmediato; el cliente pagará posteriormente mediante abonos. */
    FIADO
}
