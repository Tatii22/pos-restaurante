package com.pos.service.report;

import com.pos.dto.report.SerieDiariaDTO;
import com.pos.entity.GastoAdmin;
import com.pos.exception.BadRequestException;
import com.pos.repository.GastoAdminRepository;
import com.pos.repository.MovimientoFinancieroRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.CalculosFinancierosService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Serie diaria (ventas netas y gastos) para la gráfica del dashboard. */
@Service
@RequiredArgsConstructor
public class ReporteSerieDiariaService {

    private static final int MAX_DIAS = 366;

    private final MovimientoFinancieroRepository movimientoRepository;
    private final VentaRepository ventaRepository;
    private final GastoAdminRepository gastoAdminRepository;

    @Transactional(readOnly = true)
    public List<SerieDiariaDTO> generar(LocalDate fechaInicio, LocalDate fechaFin) {
        if (fechaInicio == null || fechaFin == null) {
            throw new BadRequestException("Las fechas son obligatorias");
        }
        if (fechaInicio.isAfter(fechaFin)) {
            throw new BadRequestException("La fecha inicio no puede ser mayor a la fecha fin");
        }
        if (ChronoUnit.DAYS.between(fechaInicio, fechaFin) >= MAX_DIAS) {
            throw new BadRequestException("El rango máximo es de un año");
        }

        LocalDateTime inicio = fechaInicio.atStartOfDay();
        LocalDateTime fin = fechaFin.atTime(23, 59, 59);
        Map<LocalDate, BigDecimal> ventas = sumarPorDia(ventaRepository.sumarVentasPorHora(inicio, fin));
        Map<LocalDate, BigDecimal> gastos = sumarPorDia(movimientoRepository.sumarGastosPorHora(
                inicio, fin, CalculosFinancierosService.TIPOS_GASTO_CAJA));
        for (GastoAdmin gasto : gastoAdminRepository.findByFechaBetween(fechaInicio, fechaFin)) {
            gastos.merge(gasto.getFecha(), gasto.getMonto(), BigDecimal::add);
        }

        // Un punto por día del rango, con 0 en los días sin movimiento
        List<SerieDiariaDTO> serie = new ArrayList<>();
        for (LocalDate d = fechaInicio; !d.isAfter(fechaFin); d = d.plusDays(1)) {
            serie.add(new SerieDiariaDTO(
                    d,
                    ventas.getOrDefault(d, BigDecimal.ZERO),
                    gastos.getOrDefault(d, BigDecimal.ZERO)));
        }
        return serie;
    }

    /** Filas [instante, monto] acumuladas por el día local de ese instante. */
    private static Map<LocalDate, BigDecimal> sumarPorDia(List<Object[]> filas) {
        Map<LocalDate, BigDecimal> porDia = new HashMap<>();
        for (Object[] fila : filas) {
            porDia.merge(((LocalDateTime) fila[0]).toLocalDate(), (BigDecimal) fila[1], BigDecimal::add);
        }
        return porDia;
    }
}
