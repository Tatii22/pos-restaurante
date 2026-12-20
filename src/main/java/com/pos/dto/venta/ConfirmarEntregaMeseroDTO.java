package com.pos.dto.venta;

import java.util.List;

/**
 * Confirmación de la caja: o una lista de ventas ({@code ventaIds}) o todas las
 * pendientes de un mesero ({@code usuario}). Exactamente una de las dos.
 */
public record ConfirmarEntregaMeseroDTO(
        List<Long> ventaIds,
        String usuario
) {
}
