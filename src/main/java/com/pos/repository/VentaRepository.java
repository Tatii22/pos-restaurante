package com.pos.repository;

import com.pos.entity.EstadoVenta;
import com.pos.entity.CondicionPago;
import com.pos.entity.Cliente;
import com.pos.entity.TipoVenta;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Venta;
import jakarta.persistence.LockModeType;
import com.pos.entity.CanalVenta;
import com.pos.entity.Usuario;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface VentaRepository extends JpaRepository<Venta, Long>, JpaSpecificationExecutor<Venta> {

    @Query("""
        select distinct v
        from Venta v
        join fetch v.usuario
        left join fetch v.detalles d
        left join fetch d.producto
        where v.id = :id
    """)
    java.util.Optional<Venta> findByIdWithDetalles(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select distinct v
        from Venta v
        join fetch v.usuario
        left join fetch v.detalles d
        left join fetch d.producto
        where v.id = :id
    """)
    java.util.Optional<Venta> findByIdWithDetallesForUpdate(@Param("id") Long id);

    @Query("""
        SELECT COALESCE(SUM(v.total), 0)
        FROM Venta v
        WHERE v.turno.id = :turnoId
          AND v.estado = :estado
    """)
    BigDecimal sumarTotalPorTurnoPorEstado(
            @Param("turnoId") Long turnoId,
            @Param("estado") EstadoVenta estado
    );

    @Override
    @EntityGraph(attributePaths = {"usuario", "pagoDetalle"})
    Page<Venta> findAll(Specification<Venta> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"usuario", "pagoDetalle"})
    List<Venta> findByFechaBetweenAndEstadoIn(
            LocalDateTime inicio,
            LocalDateTime fin,
            List<EstadoVenta> estados
    );

    @EntityGraph(attributePaths = {"usuario", "pagoDetalle"})
    List<Venta> findByTurnoAndEstadoAndFechaBetween(
            TurnoCaja turno,
            EstadoVenta estado,
            LocalDateTime inicio,
            LocalDateTime fin
    );

    boolean existsByTurnoAndTipoVentaAndEstado(
            TurnoCaja turno,
            TipoVenta tipoVenta,
            EstadoVenta estado
    );

    @EntityGraph(attributePaths = {"usuario", "pagoDetalle"})
    List<Venta> findByClienteAndEstadoAndSaldoPendienteGreaterThanOrderByFechaAsc(
            Cliente cliente,
            EstadoVenta estado,
            BigDecimal saldoPendiente
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select v
        from Venta v
        where v.cliente = :cliente
          and v.estado = :estado
          and v.saldoPendiente > :saldoPendiente
        order by v.fecha asc
    """)
    List<Venta> findPendientesByClienteForUpdate(
            @Param("cliente") Cliente cliente,
            @Param("estado") EstadoVenta estado,
            @Param("saldoPendiente") BigDecimal saldoPendiente
    );

    List<Venta> findByClienteOrderByFechaDesc(Cliente cliente);

    /** Ventas fiadas vigentes del cliente, de la más reciente a la más antigua. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select v
        from Venta v
        where v.cliente = :cliente
          and v.condicionPago = com.pos.entity.CondicionPago.FIADO
          and v.estado = com.pos.entity.EstadoVenta.DESPACHADA
        order by v.fecha desc, v.id desc
    """)
    List<Venta> findFiadasVigentesByClienteForUpdate(@Param("cliente") Cliente cliente);

    @Query("""
        SELECT COALESCE(SUM(v.saldoPendiente), 0)
        FROM Venta v
        WHERE v.cliente = :cliente
          AND v.condicionPago = :condicionPago
          AND v.estado = :estado
          AND v.saldoPendiente > 0
    """)
    BigDecimal sumarSaldoPendientePorCliente(
            @Param("cliente") Cliente cliente,
            @Param("condicionPago") CondicionPago condicionPago,
            @Param("estado") EstadoVenta estado
    );

    /**
     * Devuelve deuda total y cantidad de ventas pendientes agrupadas por cliente,
     * en una sola consulta. Elimina el problema N+1 de listarClientes.
     * Cada elemento del resultado es un Object[] con:
     *   [0] = cliente.id (Long)
     *   [1] = SUM(saldoPendiente) (BigDecimal)
     *   [2] = COUNT(*) (Long)
     *   [3] = MIN(fecha) (LocalDateTime): la venta sin pagar más antigua
     */
    @Query("""
        SELECT v.cliente.id,
               COALESCE(SUM(v.saldoPendiente), 0),
               COUNT(v),
               MIN(v.fecha)
        FROM Venta v
        WHERE v.condicionPago = com.pos.entity.CondicionPago.FIADO
          AND v.estado       = com.pos.entity.EstadoVenta.DESPACHADA
          AND v.saldoPendiente > 0
        GROUP BY v.cliente.id
    """)
    List<Object[]> sumarDeudaAgrupadaPorCliente();

    @Query("""
        SELECT COALESCE(SUM(v.saldoPendiente), 0)
        FROM Venta v
        WHERE v.condicionPago = com.pos.entity.CondicionPago.FIADO
          AND v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          AND v.saldoPendiente > 0
    """)
    BigDecimal sumarCarteraPendienteTotal();

    /** Último número de pedido del turno (0 si no hay ventas); llamar con el turno bloqueado. */
    @Query("select coalesce(max(v.numeroEnTurno), 0) from Venta v where v.turno = :turno")
    int maxNumeroEnTurno(@Param("turno") TurnoCaja turno);

    long countByTurno(TurnoCaja turno);

    @EntityGraph(attributePaths = {"usuario", "detalles", "detalles.producto"})
    java.util.Optional<Venta> findByClaveIdempotencia(String claveIdempotencia);

    /** Ventas por hora: [un instante de esa hora, total]. El día lo decide Java (ver sumarGastosPorHora). */
    @Query("""
        select min(v.fecha), sum(v.total)
        from Venta v
        where v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          and v.fecha between :inicio and :fin
        group by year(v.fecha), month(v.fecha), day(v.fecha), hour(v.fecha)
    """)
    List<Object[]> sumarVentasPorHora(@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin);

    // ─── Ventas de mesero ───────────────────────────────────────────

    @EntityGraph(attributePaths = {"usuario", "pagoDetalle"})
    List<Venta> findByTurnoAndCanalVentaAndUsuarioOrderByFechaDesc(
            TurnoCaja turno,
            CanalVenta canalVenta,
            Usuario usuario
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select v
        from Venta v
        join fetch v.usuario
        where v.id in :ids
        order by v.fecha asc
    """)
    List<Venta> findByIdInForUpdate(@Param("ids") List<Long> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select v
        from Venta v
        join fetch v.usuario u
        where v.turno = :turno
          and v.canalVenta = com.pos.entity.CanalVenta.MESERO
          and v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          and v.estadoEntregaCaja = com.pos.entity.EstadoEntregaCaja.PENDIENTE
          and lower(u.username) = lower(:username)
        order by v.fecha asc
    """)
    List<Venta> findPendientesMeseroForUpdate(
            @Param("turno") TurnoCaja turno,
            @Param("username") String username
    );

    /** [usuarioId, cantidad] de ventas de mesero sin confirmar en el turno. */
    @Query("""
        select v.usuario.id, count(v)
        from Venta v
        where v.turno = :turno
          and v.canalVenta = com.pos.entity.CanalVenta.MESERO
          and v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          and v.estadoEntregaCaja = com.pos.entity.EstadoEntregaCaja.PENDIENTE
        group by v.usuario.id
    """)
    List<Object[]> contarPendientesMeseroPorUsuario(@Param("turno") TurnoCaja turno);

    /**
     * Pendientes del turno por mesero: [usuarioId, cantidad, efectivo, transferencia].
     * LEFT JOIN para no perder ninguna venta pendiente (de esto depende el bloqueo del cierre).
     */
    @Query("""
        select v.usuario.id, count(v), coalesce(sum(p.pagoEfectivo), 0), coalesce(sum(p.pagoTransferencia), 0)
        from Venta v
        left join VentaPagoDetalle p on p.ventaId = v.id
        where v.turno = :turno
          and v.canalVenta = com.pos.entity.CanalVenta.MESERO
          and v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          and v.estadoEntregaCaja = com.pos.entity.EstadoEntregaCaja.PENDIENTE
        group by v.usuario.id
    """)
    List<Object[]> resumirPendientesMesero(@Param("turno") TurnoCaja turno);

    /** Meseros que registraron alguna venta en el turno (para mostrar a los que están al día). */
    @Query("""
        select distinct v.usuario
        from Venta v
        where v.turno = :turno
          and v.canalVenta = com.pos.entity.CanalVenta.MESERO
    """)
    List<Usuario> findMeserosConVentasEnTurno(@Param("turno") TurnoCaja turno);

    /** Detalle paginado de pendientes de un mesero; tipo = TODAS | EFECTIVO | TRANSFERENCIA (incluye mixtas). */
    @Query(value = """
        select v
        from Venta v
        left join VentaPagoDetalle p on p.ventaId = v.id
        where v.turno = :turno
          and v.canalVenta = com.pos.entity.CanalVenta.MESERO
          and v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          and v.estadoEntregaCaja = com.pos.entity.EstadoEntregaCaja.PENDIENTE
          and v.usuario.id = :usuarioId
          and (:tipo = 'TODAS'
               or (:tipo = 'EFECTIVO' and coalesce(p.pagoTransferencia, 0) = 0)
               or (:tipo = 'TRANSFERENCIA' and coalesce(p.pagoTransferencia, 0) > 0))
        order by v.fecha asc, v.id asc
    """, countQuery = """
        select count(v)
        from Venta v
        left join VentaPagoDetalle p on p.ventaId = v.id
        where v.turno = :turno
          and v.canalVenta = com.pos.entity.CanalVenta.MESERO
          and v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          and v.estadoEntregaCaja = com.pos.entity.EstadoEntregaCaja.PENDIENTE
          and v.usuario.id = :usuarioId
          and (:tipo = 'TODAS'
               or (:tipo = 'EFECTIVO' and coalesce(p.pagoTransferencia, 0) = 0)
               or (:tipo = 'TRANSFERENCIA' and coalesce(p.pagoTransferencia, 0) > 0))
    """)
    Page<Venta> findPendientesMesero(
            @Param("turno") TurnoCaja turno,
            @Param("usuarioId") Long usuarioId,
            @Param("tipo") String tipo,
            Pageable pageable
    );

    /** Conteos para los chips: [todas, solo efectivo, con transferencia]. */
    @Query("""
        select count(v),
               coalesce(sum(case when coalesce(p.pagoTransferencia, 0) = 0 then 1 else 0 end), 0),
               coalesce(sum(case when coalesce(p.pagoTransferencia, 0) > 0 then 1 else 0 end), 0)
        from Venta v
        left join VentaPagoDetalle p on p.ventaId = v.id
        where v.turno = :turno
          and v.canalVenta = com.pos.entity.CanalVenta.MESERO
          and v.estado = com.pos.entity.EstadoVenta.DESPACHADA
          and v.estadoEntregaCaja = com.pos.entity.EstadoEntregaCaja.PENDIENTE
          and v.usuario.id = :usuarioId
    """)
    List<Object[]> contarPendientesMeseroPorTipo(
            @Param("turno") TurnoCaja turno,
            @Param("usuarioId") Long usuarioId
    );
}
