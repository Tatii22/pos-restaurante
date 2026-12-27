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
import com.pos.service.TurnoCajaService;
import com.pos.service.VentaPagoDetalleService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Reversa de ventas: cancelar (venta en proceso; solo movió dinero si era fiada con abono) y
 * anular (venta despachada, devuelve el dinero cobrado al turno).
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
    private final TurnoCajaService turnos;

    @Transactional
    public Venta cancelarVenta(Long ventaId, Usuario usuario) {
        turnoCajaRepository.bloquearTurnoAbierto();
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
        devolverDinero(venta, usuario);
        venta.setEstado(EstadoVenta.CANCELADA);
        venta.setSaldoPendiente(BigDecimal.ZERO);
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
        turnoCajaRepository.bloquearTurnoAbierto();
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
        BigDecimal saldoAnterior = venta.getSaldoPendiente();
        inventario.devolverInventario(venta);
        devolverDinero(venta, usuario);

        venta.setEstado(EstadoVenta.ANULADA);
        venta.setFechaAnulacion(LocalDateTime.now());
        venta.setMotivoAnulacion(normalizeMotivoAnulacion(motivo));
        venta.setSaldoPendiente(BigDecimal.ZERO);

        Venta guardada = ventaRepository.save(venta);
        turnos.recalcularArqueoCerrado(turno, usuario);
        auditService.record(
                "VENTA_ANULADA",
                "Venta",
                guardada.getId(),
                usuario,
                turno,
                guardada.getMotivoAnulacion(),
                auditService.change("estado", EstadoVenta.DESPACHADA, EstadoVenta.ANULADA),
                auditService.change("saldoPendiente", saldoAnterior, BigDecimal.ZERO));
        return guardada;
    }

    /** Saca del turno lo que se cobró por la venta (incluye el abono inicial de una fiada). */
    private void devolverDinero(Venta venta, Usuario usuario) {
        VentaPagoDetalleDTO pago = ventaPagoDetalleService.obtener(venta.getId());
        BigDecimal efectivo = pago != null ? pago.pagoEfectivo() : BigDecimal.ZERO;
        BigDecimal transferencia = pago != null ? pago.pagoTransferencia() : BigDecimal.ZERO;
        if (efectivo.add(transferencia).signum() <= 0) {
            return;
        }
        TurnoCaja turno = venta.getTurno();
        turno.setTotalVentas(turno.getTotalVentas().subtract(efectivo.add(transferencia)));
        turnoCajaRepository.save(turno);
        fiados.anularAbonoInicial(venta);
        movimientoFinancieroService.registrarAnulacionVenta(venta, usuario, efectivo, transferencia);
    }

    private String normalizeMotivoAnulacion(String motivo) {
        if (motivo == null || motivo.isBlank()) {
            return "Sin motivo registrado";
        }
        String clean = motivo.trim().replace("\r", " ").replace("\n", " ");
        return clean.length() > 255 ? clean.substring(0, 255) : clean;
    }
}
