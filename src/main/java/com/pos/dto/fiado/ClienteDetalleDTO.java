package com.pos.dto.fiado;

import com.pos.dto.venta.ProductoPedidoDTO;
import com.pos.dto.venta.VentaResponseDTO;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record ClienteDetalleDTO(
        Long id,
        String nombre,
        String telefono,
        String direccionPredeterminada,
        String notas,
        Boolean tieneDeuda,
        BigDecimal deudaTotal,
        List<VentaResponseDTO> ventasPendientes,
        List<AbonoFiadoResponseDTO> abonos,
        /** Ventas pendientes que el usuario que consulta puede anular. */
        List<Long> ventasAnulables,
        /** Productos de cada venta pendiente, por id de venta. */
        Map<Long, List<ProductoPedidoDTO>> productosPorVenta
) {
}
