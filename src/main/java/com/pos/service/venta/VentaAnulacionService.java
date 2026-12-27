package com.pos.service.venta;

import com.pos.dto.venta.VentaPagoDetalleDTO;
import com.pos.entity.CondicionPago;
import com.pos.entity.EstadoVenta;
import com.pos.entity.TipoVenta;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.exception.BadRequestException;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.AuditService;
import com.pos.service.FiadoAnulacionService;
import com.pos.service.MovimientoFinancieroService;
import com.pos.service.VentaPagoDetalleService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Reversa de ventas: cancelar (venta en proceso, no movió dinero) y anular
 * (venta despachada, devuelve el dinero cobrado al turno).
 */
@Service
@RequiredArgsConstructor
public class VentaAnulacionService {

    private final VentaRepository ventaRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final VentaPagoDetalleService ventaPagoDetalleService;
    private final MovimientoFinancieroService movimientoFinancieroService;
    private final AuditService auditService;
    private final VentaInventarioService inventario;
    private final FiadoAnulacionService fiados;

    @Transactional
    public Venta cancelarVenta(Long ventaId, Usuario usuario) {
        Venta venta = ventaRepository.findByIdWithDetallesForUpdate(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));

        if (venta.getEstado() != EstadoVenta.EN_PROCESO) {
            throw new BadRequestException("Solo se pueden cancelar ventas en proceso");
        }

        if (venta.getTipoVenta() == TipoVenta.LOCAL && !"CAJA".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("Solo CAJA puede cancelar ventas locales");
        }

        if (venta.getTipoVenta() == TipoVenta.DOMICILIO
                && !"CAJA".equals(usuario.getRol().getNombre())
                && !"DOMI".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("No autorizado para cancelar este pedido");
        }

        inventario.devolverInventario(venta);
        venta.setEstado(EstadoVenta.CANCELADA);
        Venta guardada = ventaRepository.save(venta);
        auditService.record(
                "VENTA_CANCELADA",
                "Venta",
                guardada.getId(),
                usuario,
                guardada.getTurno(),
                null,
                auditService.change("estado", EstadoVenta.EN_PROCESO, EstadoVenta.CANCELADA));
        return guardada;
    }

    @Transactional
    public Venta anularVenta(Long ventaId, String motivo, Usuario usuario) {
        Venta venta = ventaRepository.findByIdWithDetallesForUpdate(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));

        if (venta.getEstado() != EstadoVenta.DESPACHADA) {
            throw new BadRequestException("Solo se pueden anular ventas despachadas");
        }

        // El ADMIN solo anula fiados; el resto de ventas las anula la caja
        String rol = usuario.getRol().getNombre();
        boolean esFiado = venta.getCondicionPago() == CondicionPago.FIADO;
        if (!"CAJA".equals(rol) && !("ADMIN".equals(rol) && esFiado)) {
            throw new BadRequestException("Solo CAJA puede anular ventas");
        }
        fiados.validarAnulacionVenta(venta, usuario);

        TurnoCaja turno = venta.getTurno();
        VentaPagoDetalleDTO pago = ventaPagoDetalleService.obtener(venta.getId());
        BigDecimal efectivoAplicado = pago != null ? pago.pagoEfectivo() : BigDecimal.ZERO;
        BigDecimal transferenciaAplicada = pago != null ? pago.pagoTransferencia() : BigDecimal.ZERO;

        // Siempre ajustar turno y registrar movimiento (incluye fiados con abono)
        turno.setTotalVentas(turno.getTotalVentas().subtract(efectivoAplicado.add(transferenciaAplicada)));
        turnoCajaRepository.save(turno);

        inventario.devolverInventario(venta);
        fiados.anularAbonoInicial(venta);

        venta.setEstado(EstadoVenta.ANULADA);
        venta.setFechaAnulacion(LocalDateTime.now());
        venta.setMotivoAnulacion(normalizeMotivoAnulacion(motivo));
        venta.setSaldoPendiente(BigDecimal.ZERO);

        Venta guardada = ventaRepository.save(venta);
        if (efectivoAplicado.compareTo(BigDecimal.ZERO) > 0 || transferenciaAplicada.compareTo(BigDecimal.ZERO) > 0) {
            movimientoFinancieroService.registrarAnulacionVenta(guardada, usuario, efectivoAplicado,
                    transferenciaAplicada);
        }
        auditService.record(
                "VENTA_ANULADA",
                "Venta",
                guardada.getId(),
                usuario,
                turno,
                guardada.getMotivoAnulacion(),
                auditService.change("estado", EstadoVenta.DESPACHADA, EstadoVenta.ANULADA),
                auditService.change("saldoPendiente", venta.getTotal(), BigDecimal.ZERO));
        return guardada;
    }

    private String normalizeMotivoAnulacion(String motivo) {
        if (motivo == null || motivo.isBlank()) {
            return "Sin motivo registrado";
        }
        String clean = motivo.trim().replace("\r", " ").replace("\n", " ");
        return clean.length() > 255 ? clean.substring(0, 255) : clean;
    }
}
