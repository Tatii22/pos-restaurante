package com.pos.dto.venta;

import java.math.BigDecimal;

/**
 * Resumen de un mesero en el turno abierto (sin la lista de ventas; el detalle
 * va paginado en GET /ventas/meseros/{usuarioId}/pendientes).
 * Incluye meseros al día (cantidadVentas = 0) para el toggle de la caja.
 */
public record MeseroPendientesDTO(
        Long usuarioId,
        String usuario,
        /** Nombre para mostrar (en los temporales, el que puso la caja). */
        String nombre,
        boolean temporal,
        boolean activo,
        int cantidadVentas,
        BigDecimal totalEfectivo,
        BigDecimal totalTransferencia
) {
    public boolean tienePendientes() {
        return cantidadVentas > 0;
    }

    public BigDecimal totalPendiente() {
        return totalEfectivo.add(totalTransferencia);
    }
}
