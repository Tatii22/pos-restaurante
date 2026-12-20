package com.pos.dto.venta;

import java.math.BigDecimal;

/** Resultado de una confirmación: cuántas ventas pasaron a ENTREGADO y por cuánto. */
public record ConfirmacionEntregaResponseDTO(
        int confirmadas,
        BigDecimal totalEfectivo,
        BigDecimal totalTransferencia
) {
}
