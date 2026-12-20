package com.pos.service.venta;

import java.math.BigDecimal;

/**
 * Resultado de aplicar un pago a una venta: lo que realmente se abona por cada
 * medio, lo recibido y el cambio entregado en efectivo.
 */
public record PagoAplicado(
        BigDecimal efectivoAplicado,
        BigDecimal transferenciaAplicada,
        BigDecimal efectivoRecibido,
        BigDecimal transferenciaRecibida,
        BigDecimal cambioEfectivo) {

    public static PagoAplicado cero() {
        return new PagoAplicado(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                BigDecimal.ZERO);
    }

    public BigDecimal totalAplicado() {
        return efectivoAplicado.add(transferenciaAplicada);
    }
}
