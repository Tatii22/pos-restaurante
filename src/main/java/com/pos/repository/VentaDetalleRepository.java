package com.pos.repository;

import com.pos.entity.VentaDetalle;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface VentaDetalleRepository extends JpaRepository<VentaDetalle, Long> {

    /** Detalles de varias ventas con su producto, en una sola consulta. */
    @Query("select d from VentaDetalle d join fetch d.producto where d.venta.id in :ventaIds order by d.id")
    List<VentaDetalle> findConProductoByVentaIdIn(@Param("ventaIds") Collection<Long> ventaIds);
}
