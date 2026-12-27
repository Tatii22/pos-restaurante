package com.pos.service;

import com.pos.entity.*;
import com.pos.repository.MovimientoFinancieroRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MovimientoFinancieroService {

    public static final List<MovimientoFinancieroTipo> TIPOS_INGRESO_COBRADO = List.of(
            MovimientoFinancieroTipo.VENTA_CONTADO,
            MovimientoFinancieroTipo.ABONO_FIADO,
            MovimientoFinancieroTipo.ANULACION_VENTA
    );

    private final MovimientoFinancieroRepository repository;

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarVentaContado(Venta venta, Usuario usuario, BigDecimal efectivo, BigDecimal transferencia) {
        registrar(venta.getFecha(), MovimientoFinancieroTipo.VENTA_CONTADO, MedioFinanciero.EFECTIVO, efectivo, 1,
                venta.getTurno(), venta, null, null, null, usuario, "Venta contado efectivo");
        registrar(venta.getFecha(), MovimientoFinancieroTipo.VENTA_CONTADO, MedioFinanciero.TRANSFERENCIA, transferencia, 1,
                venta.getTurno(), venta, null, null, null, usuario, "Venta contado transferencia");
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarVentaFiada(Venta venta, Usuario usuario) {
        registrar(venta.getFecha(), MovimientoFinancieroTipo.VENTA_FIADA, MedioFinanciero.CARTERA, venta.getTotal(), 1,
                venta.getTurno(), venta, null, null, null, usuario, "Venta fiada");
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarVentaFiadaConAbono(Venta venta, Usuario usuario, BigDecimal efectivo, BigDecimal transferencia) {
        registrar(venta.getFecha(), MovimientoFinancieroTipo.VENTA_FIADA, MedioFinanciero.CARTERA, venta.getTotal(), 1,
                venta.getTurno(), venta, null, null, null, usuario, "Venta fiada");
        BigDecimal abonoTotal = efectivo.add(transferencia);
        if (efectivo.compareTo(BigDecimal.ZERO) > 0) {
            registrar(venta.getFecha(), MovimientoFinancieroTipo.ABONO_CON_VENTA_FIADA, MedioFinanciero.EFECTIVO, efectivo, 1,
                    venta.getTurno(), venta, null, null, null, usuario, "Abono con venta fiada efectivo");
        }
        if (transferencia.compareTo(BigDecimal.ZERO) > 0) {
            registrar(venta.getFecha(), MovimientoFinancieroTipo.ABONO_CON_VENTA_FIADA, MedioFinanciero.TRANSFERENCIA, transferencia, 1,
                    venta.getTurno(), venta, null, null, null, usuario, "Abono con venta fiada transferencia");
        }
        registrar(venta.getFecha(), MovimientoFinancieroTipo.ABONO_CON_VENTA_FIADA, MedioFinanciero.CARTERA, abonoTotal, -1,
                venta.getTurno(), venta, null, null, null, usuario, "Reduccion cartera por abono con venta fiada");
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarAbono(AbonoFiado abono) {
        registrar(abono.getFecha(), MovimientoFinancieroTipo.ABONO_FIADO, MedioFinanciero.EFECTIVO, abono.getMontoEfectivo(), 1,
                abono.getTurno(), null, abono, null, null, abono.getUsuario(), "Abono fiado efectivo");
        registrar(abono.getFecha(), MovimientoFinancieroTipo.ABONO_FIADO, MedioFinanciero.TRANSFERENCIA, abono.getMontoTransferencia(), 1,
                abono.getTurno(), null, abono, null, null, abono.getUsuario(), "Abono fiado transferencia");
        registrar(abono.getFecha(), MovimientoFinancieroTipo.ABONO_FIADO, MedioFinanciero.CARTERA, abono.getMonto(), -1,
                abono.getTurno(), null, abono, null, null, abono.getUsuario(), "Reduccion cartera por abono");
    }

    /**
     * Reverso con el mismo tipo y dirección contraria: los netos de recaudo lo descuentan solos.
     * Lleva la fecha del abono (el momento real queda en la auditoría y en fechaAnulacion): así el
     * reporte del día en que se recibió deja de contarlo y el de hoy no queda en negativo.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarAnulacionAbono(AbonoFiado abono, Usuario usuario) {
        registrar(abono.getFecha(), MovimientoFinancieroTipo.ABONO_FIADO, MedioFinanciero.EFECTIVO, abono.getMontoEfectivo(), -1,
                abono.getTurno(), null, abono, null, null, usuario, "Anulacion abono fiado efectivo");
        registrar(abono.getFecha(), MovimientoFinancieroTipo.ABONO_FIADO, MedioFinanciero.TRANSFERENCIA, abono.getMontoTransferencia(), -1,
                abono.getTurno(), null, abono, null, null, usuario, "Anulacion abono fiado transferencia");
        registrar(abono.getFecha(), MovimientoFinancieroTipo.ABONO_FIADO, MedioFinanciero.CARTERA, abono.getMonto(), 1,
                abono.getTurno(), null, abono, null, null, usuario, "La deuda vuelve por anulacion de abono");
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarGastoCaja(GastoCaja gasto) {
        registrar(gasto.getFecha(), MovimientoFinancieroTipo.GASTO_CAJA, MedioFinanciero.EFECTIVO, gasto.getMontoEfectivo(), -1,
                gasto.getTurno(), null, null, gasto, null, gasto.getUsuario(), "Gasto caja efectivo");
        registrar(gasto.getFecha(), MovimientoFinancieroTipo.GASTO_CAJA, MedioFinanciero.TRANSFERENCIA, gasto.getMontoTransferencia(), -1,
                gasto.getTurno(), null, null, gasto, null, gasto.getUsuario(), "Gasto caja transferencia");
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarGastoAdmin(GastoAdmin gasto) {
        // Usar LocalDateTime.now() en lugar de atStartOfDay() para que el movimiento
        // quede con la hora exacta del registro. Esto permite que decorarMetricasCierre
        // use la hora de apertura del turno como filtro sin perder gastos admin
        // ni duplicarlos entre dos turnos del mismo día.
        LocalDateTime fechaMovimiento = LocalDateTime.now();
        registrar(fechaMovimiento, MovimientoFinancieroTipo.GASTO_ADMIN, MedioFinanciero.EFECTIVO, gasto.getMontoEfectivo(), -1,
                null, null, null, null, gasto, gasto.getUsuario(), "Gasto administrativo efectivo");
        registrar(fechaMovimiento, MovimientoFinancieroTipo.GASTO_ADMIN, MedioFinanciero.TRANSFERENCIA, gasto.getMontoTransferencia(), -1,
                null, null, null, null, gasto, gasto.getUsuario(), "Gasto administrativo transferencia");
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarEliminacionGastoCaja(GastoCaja gasto, Usuario usuario) {
        reversarGasto(repository.findByGastoCaja(gasto), MovimientoFinancieroTipo.ELIMINACION_GASTO_CAJA, gasto.getId(), usuario);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarEliminacionGastoAdmin(GastoAdmin gasto, Usuario usuario) {
        reversarGasto(repository.findByGastoAdmin(gasto), MovimientoFinancieroTipo.ELIMINACION_GASTO_ADMIN, gasto.getId(), usuario);
    }

    /**
     * El gasto se va a borrar: sus movimientos se quedan (son el libro de caja) pero sin apuntar a
     * él, y el reverso lleva la misma fecha y turno para que el neto de ese día quede en cero.
     */
    private void reversarGasto(List<MovimientoFinanciero> originales, MovimientoFinancieroTipo tipo, Long gastoId, Usuario usuario) {
        for (MovimientoFinanciero original : originales) {
            registrar(original.getFecha(), tipo, original.getMedio(), original.getMonto(), -original.getDireccion(),
                    original.getTurno(), null, null, null, null, usuario, "Reverso por eliminar el gasto #" + gastoId);
            original.setGastoCaja(null);
            original.setGastoAdmin(null);
            original.setDescripcion(original.getDescripcion() + " #" + gastoId + " (eliminado)");
            repository.save(original);
        }
    }

    /** Lleva la fecha de la venta por la misma razón que {@link #registrarAnulacionAbono}. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarAnulacionVenta(Venta venta, Usuario usuario, BigDecimal efectivo, BigDecimal transferencia) {
        registrar(venta.getFecha(), MovimientoFinancieroTipo.ANULACION_VENTA, MedioFinanciero.EFECTIVO, efectivo, -1,
                venta.getTurno(), venta, null, null, null, usuario, "Anulacion venta efectivo");
        registrar(venta.getFecha(), MovimientoFinancieroTipo.ANULACION_VENTA, MedioFinanciero.TRANSFERENCIA, transferencia, -1,
                venta.getTurno(), venta, null, null, null, usuario, "Anulacion venta transferencia");
    }

    /** Cambió el total de una venta fiada que ya tenía su movimiento de cartera. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarAjusteVentaFiada(Venta venta, Usuario usuario, BigDecimal diferencia) {
        registrar(venta.getFecha(), MovimientoFinancieroTipo.VENTA_FIADA, MedioFinanciero.CARTERA, diferencia.abs(), diferencia.signum(),
                venta.getTurno(), venta, null, null, null, usuario, "Ajuste venta fiada por valor del domicilio");
    }

    public boolean tieneVentaFiadaRegistrada(Venta venta) {
        return repository.existsByVentaAndTipo(venta, MovimientoFinancieroTipo.VENTA_FIADA);
    }

    @Transactional(readOnly = true)
    public List<MovimientoFinanciero> porTurno(TurnoCaja turno) {
        return repository.findByTurnoOrderByFechaAsc(turno);
    }

    @Transactional(readOnly = true)
    public List<MovimientoFinanciero> porPeriodo(LocalDateTime inicio, LocalDateTime fin) {
        return repository.findByFechaBetweenOrderByFechaAsc(inicio, fin);
    }

    @Transactional(readOnly = true)
    public BigDecimal sumarTurnoMedioTipos(TurnoCaja turno, MedioFinanciero medio, Collection<MovimientoFinancieroTipo> tipos) {
        return repository.sumarNetoPorTurnoMedioTipos(turno, medio, tipos);
    }

    @Transactional(readOnly = true)
    public BigDecimal sumarPeriodoMedioTipos(LocalDateTime inicio, LocalDateTime fin, MedioFinanciero medio, Collection<MovimientoFinancieroTipo> tipos) {
        return repository.sumarNetoPorPeriodoMedioTipos(inicio, fin, medio, tipos);
    }

    private void registrar(
            LocalDateTime fecha,
            MovimientoFinancieroTipo tipo,
            MedioFinanciero medio,
            BigDecimal monto,
            int direccion,
            TurnoCaja turno,
            Venta venta,
            AbonoFiado abono,
            GastoCaja gastoCaja,
            GastoAdmin gastoAdmin,
            Usuario usuario,
            String descripcion
    ) {
        BigDecimal valor = safe(monto);
        if (valor.compareTo(BigDecimal.ZERO) == 0) {
            return;
        }
        repository.save(MovimientoFinanciero.builder()
                .fecha(fecha != null ? fecha : LocalDateTime.now())
                .tipo(tipo)
                .medio(medio)
                .monto(valor)
                .direccion(direccion < 0 ? -1 : 1)
                .turno(turno)
                .venta(venta)
                .abonoFiado(abono)
                .gastoCaja(gastoCaja)
                .gastoAdmin(gastoAdmin)
                .usuario(usuario)
                .descripcion(descripcion)
                .build());
    }

    private BigDecimal safe(BigDecimal value) {
        return value == null || value.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : value;
    }
}
