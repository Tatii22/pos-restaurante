package com.pos.repository;

import com.pos.entity.*;
import com.pos.entity.GastoAdmin;
import com.pos.entity.GastoCaja;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface MovimientoFinancieroRepository extends JpaRepository<MovimientoFinanciero, Long> {

    List<MovimientoFinanciero> findByTurnoOrderByFechaAsc(TurnoCaja turno);

    List<MovimientoFinanciero> findByFechaBetweenOrderByFechaAsc(LocalDateTime inicio, LocalDateTime fin);

    List<MovimientoFinanciero> findByGastoCaja(GastoCaja gasto);

    List<MovimientoFinanciero> findByGastoAdmin(GastoAdmin gasto);

    boolean existsByVentaAndTipo(Venta venta, MovimientoFinancieroTipo tipo);

    @Query("""
            select coalesce(sum(m.monto * m.direccion), 0)
            from MovimientoFinanciero m
            where m.turno = :turno
              and m.medio = :medio
            """)
    BigDecimal sumarNetoPorTurnoYMedio(@Param("turno") TurnoCaja turno, @Param("medio") MedioFinanciero medio);

    @Query("""
            select coalesce(sum(m.monto * m.direccion), 0)
            from MovimientoFinanciero m
            where m.turno = :turno
              and m.medio = :medio
              and m.tipo in :tipos
            """)
    BigDecimal sumarNetoPorTurnoMedioTipos(
            @Param("turno") TurnoCaja turno,
            @Param("medio") MedioFinanciero medio,
            @Param("tipos") Collection<MovimientoFinancieroTipo> tipos
    );

    @Query("""
            select coalesce(sum(m.monto * m.direccion), 0)
            from MovimientoFinanciero m
            where m.fecha between :inicio and :fin
              and m.medio = :medio
              and m.tipo in :tipos
            """)
    BigDecimal sumarNetoPorPeriodoMedioTipos(
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin,
            @Param("medio") MedioFinanciero medio,
            @Param("tipos") Collection<MovimientoFinancieroTipo> tipos
    );

    /**
     * Gastos administrativos registrados durante un turno, sin contar los que se anotaron con
     * fecha de un día anterior a {@code dia}: esos son gasto de su día, no de este turno.
     */
    @Query("""
            select coalesce(sum(m.monto * m.direccion), 0)
            from MovimientoFinanciero m
            left join m.gastoAdmin g
            where m.fecha between :inicio and :fin
              and m.medio = :medio
              and m.tipo in :tipos
              and (g.id is null or g.fecha >= :dia)
            """)
    BigDecimal sumarNetoAdminDelTurno(
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin,
            @Param("dia") LocalDate dia,
            @Param("medio") MedioFinanciero medio,
            @Param("tipos") Collection<MovimientoFinancieroTipo> tipos
    );

    /**
     * Gastos netos de caja por hora: [un instante de esa hora, gastos]. El día lo decide Java con
     * ese instante; agrupar por la fecha de la BD la corre un día cuando su zona no es la local.
     */
    @Query("""
            select min(m.fecha), -sum(m.monto * m.direccion)
            from MovimientoFinanciero m
            where m.fecha between :inicio and :fin
              and m.tipo in :tipos
            group by year(m.fecha), month(m.fecha), day(m.fecha), hour(m.fecha)
            """)
    List<Object[]> sumarGastosPorHora(
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin,
            @Param("tipos") Collection<MovimientoFinancieroTipo> tipos
    );
}
