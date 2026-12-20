package com.pos.dto.mesero;

/** Respuesta de creación: el PIN va en claro solo aquí (y al regenerarlo). */
public record MeseroTemporalCreadoDTO(
        Long id,
        String nombre,
        String pin
) {
}
