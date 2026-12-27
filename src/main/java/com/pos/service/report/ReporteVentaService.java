package com.pos.service.report;

import org.springframework.transaction.annotation.Transactional;
import com.pos.dto.report.ReporteVentaDTO;
import com.pos.dto.venta.VentaResponseDTO;
import com.pos.entity.AbonoFiado;
import com.pos.entity.CondicionPago;
import com.pos.entity.EstadoVenta;
import com.pos.entity.GastoAdmin;
import com.pos.entity.MedioFinanciero;
import com.pos.entity.Venta;
import com.pos.exception.BadRequestException;
import com.pos.repository.AbonoFiadoRepository;
import com.pos.repository.GastoAdminRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.CalculosFinancierosService;
import com.pos.service.VentaService;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class ReporteVentaService {

    private final VentaRepository ventaRepository;
    private final AbonoFiadoRepository abonoFiadoRepository;
    private final GastoAdminRepository gastoAdminRepository;
    private final VentaService ventaService;
    private final CalculosFinancierosService calculosFinancierosService;

    public ReporteVentaService(
            VentaRepository ventaRepository,
            AbonoFiadoRepository abonoFiadoRepository,
            GastoAdminRepository gastoAdminRepository,
            VentaService ventaService,
            CalculosFinancierosService calculosFinancierosService
    ) {
        this.ventaRepository = ventaRepository;
        this.abonoFiadoRepository = abonoFiadoRepository;
        this.gastoAdminRepository = gastoAdminRepository;
        this.ventaService = ventaService;
        this.calculosFinancierosService = calculosFinancierosService;
    }

    @Transactional(readOnly = true)
    public ReporteVentaDTO generarReporteVentas(LocalDate fechaInicio, LocalDate fechaFin) {
        if (fechaInicio == null || fechaFin == null) {
            throw new BadRequestException("Las fechas son obligatorias");
        }
        if (fechaInicio.isAfter(fechaFin)) {
            throw new BadRequestException("La fecha inicio no puede ser mayor a la fecha fin");
        }
        LocalDateTime inicio = fechaInicio.atStartOfDay();
        LocalDateTime fin = fechaFin.atTime(23, 59, 59);

        // Criterio unificado: todas las métricas cuentan las ventas DESPACHADA (no anuladas)
        // con fecha en el rango, sin importar si su turno está abierto o cerrado.
        List<Venta> ventas = ventaRepository.findByFechaBetweenAndEstadoIn(
                inicio,
                fin,
                List.of(EstadoVenta.DESPACHADA)
        );

        BigDecimal totalBruto = BigDecimal.ZERO;
        BigDecimal totalDescuentos = BigDecimal.ZERO;
        BigDecimal totalNeto = BigDecimal.ZERO;
        BigDecimal totalMontoContado = BigDecimal.ZERO;
        BigDecimal totalMontoFiado = BigDecimal.ZERO;
        BigDecimal carteraPendiente = BigDecimal.ZERO;
        long totalVentasContado = 0;
        long totalVentasFiadas = 0;
        BigDecimal totalAbonos = BigDecimal.ZERO;
        BigDecimal totalAbonosEfectivo = BigDecimal.ZERO;
        BigDecimal totalAbonosTransferencia = BigDecimal.ZERO;

        for (Venta venta : ventas) {
            BigDecimal descuento = obtenerDescuento(venta);
            BigDecimal totalFinal = venta.getTotal() != null ? venta.getTotal() : BigDecimal.ZERO;
            totalBruto = totalBruto.add(totalFinal.add(descuento));
            totalDescuentos = totalDescuentos.add(descuento);
            totalNeto = totalNeto.add(totalFinal);
            if (venta.getCondicionPago() == CondicionPago.FIADO) {
                totalVentasFiadas++;
                totalMontoFiado = totalMontoFiado.add(totalFinal);
                carteraPendiente = carteraPendiente.add(venta.getSaldoPendiente() != null ? venta.getSaldoPendiente() : BigDecimal.ZERO);
            } else {
                totalVentasContado++;
                totalMontoContado = totalMontoContado.add(totalFinal);
            }
        }

        BigDecimal totalEfectivo = calculosFinancierosService.sumarRecaudoPorPeriodo(inicio, fin, MedioFinanciero.EFECTIVO);
        BigDecimal totalTransferencia = calculosFinancierosService.sumarRecaudoPorPeriodo(inicio, fin, MedioFinanciero.TRANSFERENCIA);

        List<VentaResponseDTO> ventasDTO = ventaService.construirRespuestas(ventas);

        List<AbonoFiado> abonosPeriodo = abonoFiadoRepository.findByFechaBetweenAndFechaAnulacionIsNullOrderByFechaAsc(inicio, fin);
        for (AbonoFiado a : abonosPeriodo) {
            BigDecimal monto = a.getMonto() != null ? a.getMonto() : BigDecimal.ZERO;
            BigDecimal montoE = a.getMontoEfectivo() != null ? a.getMontoEfectivo() : BigDecimal.ZERO;
            BigDecimal montoT = a.getMontoTransferencia() != null ? a.getMontoTransferencia() : BigDecimal.ZERO;
            totalAbonos = totalAbonos.add(monto);
            totalAbonosEfectivo = totalAbonosEfectivo.add(montoE);
            totalAbonosTransferencia = totalAbonosTransferencia.add(montoT);
        }

        ReporteVentaDTO reporte = new ReporteVentaDTO();
        reporte.setFechaInicio(fechaInicio);
        reporte.setFechaFin(fechaFin);
        reporte.setTotalVentas((long) ventas.size());
        reporte.setTotalBruto(totalBruto);
        reporte.setTotalDescuentos(totalDescuentos);
        reporte.setTotalNeto(totalNeto);
        reporte.setTotalEfectivo(totalEfectivo);
        reporte.setTotalTransferencia(totalTransferencia);
        reporte.setTotalAbonos(totalAbonos);
        reporte.setTotalAbonosEfectivo(totalAbonosEfectivo);
        reporte.setTotalAbonosTransferencia(totalAbonosTransferencia);
        reporte.setTotalVentasContado(totalVentasContado);
        reporte.setTotalVentasFiadas(totalVentasFiadas);
        reporte.setTotalMontoContado(totalMontoContado);
        reporte.setTotalMontoFiado(totalMontoFiado);
        reporte.setCarteraGenerada(totalMontoFiado);
        reporte.setCarteraPendiente(carteraPendiente);
        reporte.setCarteraPendienteTotal(ventaRepository.sumarCarteraPendienteTotal());
        reporte.setTotalGastos(totalGastos(fechaInicio, fechaFin, inicio, fin));
        reporte.setRecaudoReal(totalEfectivo.add(totalTransferencia));
        reporte.setVentas(ventasDTO);

        return reporte;
    }

    /** Gastos de caja y administrativos del período, igual que en rentabilidad (los usan los exportes). */
    private BigDecimal totalGastos(LocalDate fechaInicio, LocalDate fechaFin, LocalDateTime inicio, LocalDateTime fin) {
        List<GastoAdmin> gastosAdmin = gastoAdminRepository.findByFechaBetween(fechaInicio, fechaFin);
        BigDecimal total = BigDecimal.ZERO;
        for (MedioFinanciero medio : CalculosFinancierosService.MEDIOS_EFECTIVO_TRANSFERENCIA) {
            total = total.add(calculosFinancierosService.sumarGastosCajaPeriodo(inicio, fin, medio))
                    .add(calculosFinancierosService.sumarGastosAdmin(gastosAdmin, medio));
        }
        return total;
    }

    private BigDecimal obtenerDescuento(Venta venta) {
        return venta.getDescuentoValor() != null ? venta.getDescuentoValor() : BigDecimal.ZERO;
    }
}
