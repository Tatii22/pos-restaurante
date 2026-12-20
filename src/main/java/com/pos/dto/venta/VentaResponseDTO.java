package com.pos.dto.venta;

import com.pos.entity.CanalVenta;
import com.pos.entity.EstadoEntregaCaja;
import com.pos.entity.EstadoVenta;
import com.pos.entity.FormaPago;
import com.pos.entity.TipoVenta;
import com.pos.entity.CondicionPago;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record VentaResponseDTO(
        Long id,
        LocalDateTime fecha,
        TipoVenta tipoVenta,
        EstadoVenta estado,
        String clienteNombre,
        String telefono,
        String direccion,
        BigDecimal valorDomicilio,
        Boolean paraLlevar,
        BigDecimal descuentoPorcentaje,
        BigDecimal descuentoValor,
        BigDecimal total,
        FormaPago formaPago,
        BigDecimal pagoEfectivo,
        BigDecimal pagoTransferencia,
        CondicionPago condicionPago,
        BigDecimal saldoPendiente,
        Long clienteId,
        CanalVenta canalVenta,
        EstadoEntregaCaja estadoEntregaCaja,
        String usuario,
        /** Nombre para mostrar de quien registró la venta (mesero temporal: el que puso la caja). */
        String usuarioNombre,
        Boolean usuarioTemporal,
        /** Número del pedido en el turno (el que se muestra; el id es interno). */
        Integer numeroEnTurno
) {}
