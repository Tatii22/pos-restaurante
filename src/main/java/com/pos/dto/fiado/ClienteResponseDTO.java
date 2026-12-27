package com.pos.dto.fiado;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ClienteResponseDTO(
        Long id,
        String nombre,
        String telefono,
        String direccionPredeterminada,
        String notas,
        Boolean activo,
        Boolean tieneDeuda,
        BigDecimal deudaTotal,
        long ventasPendientes,
        /** Fecha de la venta sin pagar más antigua; null si no debe. */
        LocalDateTime deudaDesde
) {
}
