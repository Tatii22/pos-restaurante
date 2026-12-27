package com.pos.service.venta;

import com.pos.dto.venta.VentaFiadoDTO;
import com.pos.entity.AbonoFiado;
import com.pos.entity.Cliente;
import com.pos.entity.CondicionPago;
import com.pos.entity.EstadoVenta;
import com.pos.entity.FormaPago;
import com.pos.entity.TipoVenta;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.exception.BadRequestException;
import com.pos.repository.AbonoFiadoRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.AuditService;
import com.pos.service.FiadoService;
import com.pos.service.MovimientoFinancieroService;
import com.pos.service.VentaPagoDetalleService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Ventas a crédito: pasar un domicilio en proceso a fiado y registrar el abono
 * inicial que acompaña a una venta fiada.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class VentaFiadoService {

    private final VentaRepository ventaRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final AbonoFiadoRepository abonoFiadoRepository;
    private final VentaPagoDetalleService ventaPagoDetalleService;
    private final FiadoService fiadoService;
    private final MovimientoFinancieroService movimientoFinancieroService;
    private final AuditService auditService;
    private final VentaPagoCalculoService pagoCalculo;

    @Transactional
    public Venta marcarVentaDomicilioComoFiado(Long ventaId, VentaFiadoDTO dto, Usuario usuario) {
        turnoCajaRepository.bloquearTurnoAbierto();
        Venta venta = ventaRepository.findByIdWithDetallesForUpdate(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));

        if (venta.getTipoVenta() != TipoVenta.DOMICILIO) {
            throw new BadRequestException("Solo se pueden marcar como fiado los domicilios");
        }
        if (venta.getEstado() != EstadoVenta.EN_PROCESO) {
            throw new BadRequestException("Solo se pueden marcar como fiado los pedidos en proceso");
        }
        if (venta.getCondicionPago() == CondicionPago.FIADO) {
            return venta;
        }

        Cliente cliente;
        if (venta.getCliente() != null) {
            // El nombre escrito en el pedido no renombra al cliente dueño del teléfono
            cliente = venta.getCliente();
        } else {
            cliente = fiadoService.resolverClienteVenta(true, dto.clienteId(), dto.clienteNombre(),
                    dto.clienteTelefono());
        }

        BigDecimal pagoEfectivo = pagoCalculo.nonNegative(dto.pagoEfectivo());
        BigDecimal pagoTransferencia = pagoCalculo.nonNegative(dto.pagoTransferencia());
        boolean hayAbono = pagoEfectivo.compareTo(BigDecimal.ZERO) > 0
                || pagoTransferencia.compareTo(BigDecimal.ZERO) > 0;
        TurnoCaja turno = venta.getTurno();

        venta.setCliente(cliente);
        venta.setCondicionPago(CondicionPago.FIADO);
        venta.setFormaPago(FormaPago.FIADO);
        venta.setEstado(EstadoVenta.DESPACHADA);

        PagoAplicado pagoAplicado;
        if (hayAbono) {
            pagoAplicado = pagoCalculo.calcularPagoFiadoAbono(venta.getTotal(), pagoEfectivo, pagoTransferencia);
            venta.setSaldoPendiente(venta.getTotal().subtract(pagoAplicado.totalAplicado()));
            turno.setTotalVentas(turno.getTotalVentas().add(pagoAplicado.totalAplicado()));
        } else {
            pagoAplicado = PagoAplicado.cero();
            venta.setSaldoPendiente(venta.getTotal());
        }

        if (cliente != null) {
            if (dto.clienteNombre() != null && !dto.clienteNombre().isBlank()) {
                venta.setClienteNombre(dto.clienteNombre().trim());
            } else if (venta.getClienteNombre() == null || venta.getClienteNombre().isBlank()) {
                venta.setClienteNombre(cliente.getNombre());
            }
            venta.setTelefono(cliente.getTelefono());
        }

        log.info("[MARCAR_FIADO] ventaId={} clienteId={} total={} saldoPendiente={} abono={}",
                venta.getId(), cliente != null ? cliente.getId() : null, venta.getTotal(),
                venta.getSaldoPendiente(), pagoAplicado.totalAplicado());

        turnoCajaRepository.save(turno);
        Venta ventaGuardada = ventaRepository.save(venta);
        ventaPagoDetalleService.guardar(
                ventaGuardada.getId(),
                pagoAplicado.efectivoAplicado(),
                pagoAplicado.transferenciaAplicada(),
                pagoAplicado.efectivoRecibido(),
                pagoAplicado.transferenciaRecibida(),
                pagoAplicado.cambioEfectivo());

        if (hayAbono) {
            movimientoFinancieroService.registrarVentaFiadaConAbono(ventaGuardada, usuario,
                    pagoAplicado.efectivoAplicado(), pagoAplicado.transferenciaAplicada());
            if (ventaGuardada.getCliente() != null) {
                guardarAbonoInicial(ventaGuardada, usuario, turno, pagoAplicado);
            }
        } else {
            movimientoFinancieroService.registrarVentaFiada(ventaGuardada, usuario);
        }

        auditService.record(
                "VENTA_DOMICILIO_FIADO",
                "Venta",
                ventaGuardada.getId(),
                usuario,
                ventaGuardada.getTurno(),
                null,
                auditService.change("condicionPago", CondicionPago.CONTADO, CondicionPago.FIADO),
                auditService.change("formaPago", null, FormaPago.FIADO),
                auditService.change("estado", EstadoVenta.EN_PROCESO, EstadoVenta.DESPACHADA),
                auditService.change("clienteId", null, cliente != null ? cliente.getId() : null));
        return ventaGuardada;
    }

    /**
     * Guarda el abono con el que el cliente paga parte de una venta fiada en el
     * momento de registrarla. La venta debe tener cliente.
     */
    public void guardarAbonoInicial(Venta ventaGuardada, Usuario usuario, TurnoCaja turno, PagoAplicado pagoAplicado) {
        BigDecimal efectivoAplicado = pagoAplicado.efectivoAplicado();
        BigDecimal transferenciaAplicada = pagoAplicado.transferenciaAplicada();

        boolean hayTransferencia = transferenciaAplicada.compareTo(BigDecimal.ZERO) > 0;
        boolean hayEfectivo = efectivoAplicado.compareTo(BigDecimal.ZERO) > 0;
        FormaPago formaPagoAbono = hayTransferencia && hayEfectivo ? FormaPago.MIXTO
                : hayTransferencia ? FormaPago.TRANSFERENCIA
                : FormaPago.EFECTIVO;

        abonoFiadoRepository.save(
                AbonoFiado.builder()
                        .fecha(LocalDateTime.now())
                        .monto(efectivoAplicado.add(transferenciaAplicada))
                        .montoEfectivo(efectivoAplicado)
                        .montoTransferencia(transferenciaAplicada)
                        .formaPago(formaPagoAbono)
                        .cliente(ventaGuardada.getCliente())
                        .venta(ventaGuardada)
                        .usuario(usuario)
                        .turno(turno)
                        .build());
    }
}
