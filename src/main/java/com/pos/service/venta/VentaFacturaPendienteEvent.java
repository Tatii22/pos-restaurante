package com.pos.service.venta;

import java.math.BigDecimal;

/**
 * Una venta quedó cobrada (registro local o despacho de domicilio) y su factura
 * debe imprimirse cuando la transacción confirme. Lleva los montos aplicados por
 * medio de pago para que el ticket muestre el mismo desglose que se guardó.
 */
public record VentaFacturaPendienteEvent(Long ventaId, BigDecimal efectivo, BigDecimal transferencia) {
}
