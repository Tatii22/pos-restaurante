package com.pos.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "abonos_fiado", uniqueConstraints = @UniqueConstraint(
        name = "uk_abonos_clave_idempotencia", columnNames = "clave_idempotencia"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AbonoFiado {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDateTime fecha;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal monto;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal montoEfectivo;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal montoTransferencia;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private FormaPago formaPago;

    @Column(length = 255)
    private String observacion;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Cliente cliente;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "turno_id")
    private TurnoCaja turno;

    /** Venta fiada que se registró con este abono inicial; null en los abonos a la deuda. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "venta_id")
    private Venta venta;

    /** Con fecha, el abono está anulado: no cuenta en reportes y su deuda volvió al cliente. */
    @Column(name = "fecha_anulacion")
    private LocalDateTime fechaAnulacion;

    @Column(name = "motivo_anulacion", length = 255)
    private String motivoAnulacion;

    /** Clave que manda el frontend para no cobrar dos veces el mismo abono si se reintenta. */
    @Column(name = "clave_idempotencia", length = 64)
    private String claveIdempotencia;
}
