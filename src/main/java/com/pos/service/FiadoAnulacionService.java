package com.pos.service;

import com.pos.dto.venta.VentaPagoDetalleDTO;
import com.pos.entity.AbonoFiado;
import com.pos.entity.CondicionPago;
import com.pos.entity.EstadoTurno;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.exception.BadRequestException;
import com.pos.repository.AbonoFiadoRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.VentaRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * Reglas para deshacer registros de fiado: la CAJA solo los de su turno abierto,
 * el ADMIN cualquiera. Una venta fiada con abonos posteriores no se anula hasta
 * anular esos abonos; si no, el dinero ya abonado se perdería.
 */
@Service
@RequiredArgsConstructor
public class FiadoAnulacionService {

    private final AbonoFiadoRepository abonoFiadoRepository;
    private final VentaRepository ventaRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final VentaPagoDetalleService ventaPagoDetalleService;
    private final MovimientoFinancieroService movimientoFinancieroService;
    private final AuditService auditService;
    private final TurnoCajaService turnos;

    public boolean puedeAnular(Usuario usuario, TurnoCaja turno) {
        String rol = usuario.getRol().getNombre();
        return "ADMIN".equals(rol)
                || ("CAJA".equals(rol) && turno != null && turno.getEstado() == EstadoTurno.ABIERTO);
    }

    /** Lo que se abonó a la venta después de registrarla (sin contar el abono inicial). */
    public BigDecimal abonadoDespues(Venta venta) {
        return venta.getTotal().subtract(pagoInicial(venta)).subtract(venta.getSaldoPendiente());
    }

    public void validarAnulacionVenta(Venta venta, Usuario usuario) {
        if (venta.getCondicionPago() != CondicionPago.FIADO) {
            // Al cerrar se contó ese dinero: anularla después descuadra un arqueo ya firmado
            if (venta.getTurno().getEstado() != EstadoTurno.ABIERTO) {
                throw new BadRequestException("Esta venta es de un turno cerrado: ya no se puede anular");
            }
            return;
        }
        if (!puedeAnular(usuario, venta.getTurno())) {
            throw new BadRequestException(
                    "Esta venta fiada es de un turno cerrado: solo el administrador puede anularla");
        }
        if (abonadoDespues(venta).signum() > 0) {
            throw new BadRequestException(
                    "Esta venta fiada ya tiene abonos. Anula primero los abonos del cliente");
        }
    }

    /** El abono inicial se anula con su venta: el dinero lo devuelve la anulación de la venta. */
    public void anularAbonoInicial(Venta venta) {
        BigDecimal inicial = pagoInicial(venta);
        if (venta.getCondicionPago() != CondicionPago.FIADO || venta.getCliente() == null || inicial.signum() <= 0) {
            return;
        }
        List<AbonoFiado> abonos = abonoFiadoRepository.findByVentaAndFechaAnulacionIsNull(venta);
        if (abonos.isEmpty()) {
            // Ventas anteriores a la columna venta_id: mismo cliente, turno y monto, sin movimiento propio
            Set<Long> aDeuda = abonoFiadoRepository.findIdsAbonosADeuda(venta.getCliente());
            abonos = abonoFiadoRepository.findByClienteOrderByFechaDesc(venta.getCliente()).stream()
                    .filter(a -> a.getFechaAnulacion() == null && a.getVenta() == null && !aDeuda.contains(a.getId()))
                    .filter(a -> a.getTurno() != null && a.getTurno().getId().equals(venta.getTurno().getId()))
                    .filter(a -> a.getMonto().compareTo(inicial) == 0)
                    .limit(1)
                    .toList();
        }
        for (AbonoFiado abono : abonos) {
            abono.setFechaAnulacion(LocalDateTime.now());
            abono.setMotivoAnulacion("Se anuló la venta fiada");
            abonoFiadoRepository.save(abono);
        }
    }

    @Transactional
    public AbonoFiado anularAbono(Long abonoId, String motivo, Usuario usuario) {
        // El turno va primero; si no es el abierto también se bloquea más abajo para corregirlo
        turnoCajaRepository.bloquearTurnoAbierto();
        AbonoFiado abono = abonoFiadoRepository.findByIdForUpdate(abonoId)
                .orElseThrow(() -> new BadRequestException("Abono no encontrado"));

        TurnoCaja turno = abono.getTurno() == null ? null
                : turnoCajaRepository.findByIdForUpdate(abono.getTurno().getId()).orElse(null);

        if (!puedeAnular(usuario, turno)) {
            throw new BadRequestException("Este abono no es del turno abierto: solo el administrador puede anularlo");
        }
        if (abono.getFechaAnulacion() != null) {
            throw new BadRequestException("Este abono ya está anulado");
        }
        if (abono.getVenta() != null
                || !abonoFiadoRepository.findIdsAbonosADeuda(abono.getCliente()).contains(abono.getId())) {
            throw new BadRequestException("Este abono se recibió con una venta fiada: anula la venta");
        }

        devolverDeuda(abono);

        abono.setFechaAnulacion(LocalDateTime.now());
        abono.setMotivoAnulacion(motivo.trim().replace("\r", " ").replace("\n", " "));
        abonoFiadoRepository.save(abono);

        if (turno != null) {
            turno.setTotalVentas(turno.getTotalVentas().subtract(abono.getMonto()));
            turnoCajaRepository.save(turno);
        }
        movimientoFinancieroService.registrarAnulacionAbono(abono, usuario);
        turnos.recalcularArqueoCerrado(turno, usuario);
        auditService.record(
                "ABONO_FIADO_ANULADO", "AbonoFiado", abono.getId(),
                usuario, turno, abono.getMotivoAnulacion(),
                auditService.change("clienteId", null, abono.getCliente().getId()),
                auditService.change("monto", abono.getMonto(), BigDecimal.ZERO));
        return abono;
    }

    /** Los abonos pagan primero lo más antiguo; al anular se devuelve primero a lo más reciente. */
    private void devolverDeuda(AbonoFiado abono) {
        BigDecimal restante = abono.getMonto();
        for (Venta venta : ventaRepository.findFiadasVigentesByClienteForUpdate(abono.getCliente())) {
            if (restante.signum() <= 0) {
                break;
            }
            BigDecimal devuelto = abonadoDespues(venta).max(BigDecimal.ZERO).min(restante);
            venta.setSaldoPendiente(venta.getSaldoPendiente().add(devuelto));
            ventaRepository.save(venta);
            restante = restante.subtract(devuelto);
        }
        if (restante.signum() > 0) {
            throw new BadRequestException(
                    "No se puede anular: la venta que pagó este abono ya fue anulada");
        }
    }

    private BigDecimal pagoInicial(Venta venta) {
        VentaPagoDetalleDTO pago = ventaPagoDetalleService.obtener(venta.getId());
        return pago == null ? BigDecimal.ZERO : pago.pagoEfectivo().add(pago.pagoTransferencia());
    }
}
