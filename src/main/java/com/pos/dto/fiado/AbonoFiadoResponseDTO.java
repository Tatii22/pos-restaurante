package com.pos.dto.fiado;

import com.pos.entity.FormaPago;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AbonoFiadoResponseDTO(
        Long id,
        LocalDateTime fecha,
        BigDecimal monto,
        BigDecimal montoEfectivo,
        BigDecimal montoTransferencia,
        FormaPago formaPago,
        String observacion,
        String usuario,
        Long turnoId,
        /** Efectivo que debe devolverse al cliente. Cero si no aplica. */
        BigDecimal cambioEfectivo,
        /** Se recibió al registrar una venta fiada: se cancela junto con la venta. */
        boolean inicial,
        LocalDateTime fechaAnulacion,
        String motivoAnulacion,
        /** El usuario que consulta puede anularlo. */
        boolean anulable
) {
}
