package com.pos.dto.venta;

import java.math.BigDecimal;
import java.util.List;

/** Lo que un mesero tiene pendiente por confirmar en el turno abierto. */
public record MeseroPendientesDTO(
        String usuario,
        /** Nombre para mostrar (en los temporales, el que puso la caja). */
        String nombre,
        boolean temporal,
        int cantidadVentas,
        BigDecimal totalEfectivo,
        BigDecimal totalTransferencia,
        List<VentaMeseroItemDTO> ventas
) {
}
