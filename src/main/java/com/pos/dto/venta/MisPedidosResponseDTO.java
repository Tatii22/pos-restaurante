package com.pos.dto.venta;

import java.math.BigDecimal;
import java.util.List;

/** Ventas del mesero en el turno abierto y lo que le falta por confirmar con la caja. */
public record MisPedidosResponseDTO(
        BigDecimal efectivoPorEntregar,
        BigDecimal transferenciaPorVerificar,
        int ventasPorConfirmar,
        List<VentaMeseroItemDTO> ventas
) {
}
