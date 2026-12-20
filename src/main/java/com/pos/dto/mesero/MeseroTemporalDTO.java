package com.pos.dto.mesero;

import java.time.LocalDateTime;

/** Mesero temporal del turno abierto, como lo ve la caja. */
public record MeseroTemporalDTO(
        Long id,
        String nombre,
        boolean activo,
        boolean bloqueado,
        LocalDateTime bloqueadoHasta,
        long ventasPendientes
) {
}
