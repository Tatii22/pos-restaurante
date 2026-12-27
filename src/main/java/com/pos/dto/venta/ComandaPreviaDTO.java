package com.pos.dto.venta;

/** Resultado de mandar la comanda a cocina antes de cobrar; {@code advertencia} es null si salió bien. */
public record ComandaPreviaDTO(String advertencia) {
}
