package com.pos.dto.venta;

import java.util.List;

/** Una página de ventas pendientes de un mesero, con los conteos para los chips de filtro. */
public record PendientesMeseroPaginaDTO(
        List<VentaMeseroItemDTO> ventas,
        int page,
        int size,
        long totalElements,
        boolean hasNext,
        long cantidadTodas,
        long cantidadEfectivo,
        long cantidadTransferencia
) {
}
