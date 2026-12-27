package com.pos.dto.venta;

import com.pos.entity.EstadoEntregaCaja;
import com.pos.entity.EstadoVenta;
import com.pos.entity.FormaPago;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Una venta de mesero con el desglose de lo que la caja debe recibir o verificar. */
public record VentaMeseroItemDTO(
        Long id,
        LocalDateTime fecha,
        BigDecimal total,
        FormaPago formaPago,
        BigDecimal pagoEfectivo,
        BigDecimal pagoTransferencia,
        EstadoVenta estado,
        EstadoEntregaCaja estadoEntregaCaja,
        Boolean paraLlevar,
        /** Número del pedido en el turno, el mismo del historial. */
        Integer numeroEnTurno,
        List<ProductoPedidoDTO> productos
) {
}
