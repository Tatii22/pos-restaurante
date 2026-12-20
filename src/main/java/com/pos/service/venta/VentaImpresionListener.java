package com.pos.service.venta;

import com.pos.repository.VentaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Imprime la factura de una venta solo después de que su transacción confirmó.
 * Así la impresora (lenta o apagada) no mantiene bloqueado el turno, y no sale
 * ticket de una venta que terminó en rollback. Un fallo de impresión se loguea
 * y no afecta a la venta, que ya está guardada.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class VentaImpresionListener {

    private final VentaRepository ventaRepository;
    private final VentaImpresionService impresion;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void imprimirFactura(VentaFacturaPendienteEvent event) {
        ventaRepository.findByIdWithDetalles(event.ventaId()).ifPresentOrElse(
                venta -> impresion.imprimirFacturaSeguro(venta, event.efectivo(), event.transferencia()),
                () -> log.warn("No se imprimió la factura: la venta {} no existe", event.ventaId()));
    }
}
