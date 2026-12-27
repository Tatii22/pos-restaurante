package com.pos.entity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;


@Entity
@Table(name = "ventas", uniqueConstraints = {
        @UniqueConstraint(name = "uk_ventas_turno_numero", columnNames = {"turno_id", "numero_en_turno"}),
        @UniqueConstraint(name = "uk_ventas_clave_idempotencia", columnNames = "clave_idempotencia")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Venta {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Version
    private Long version;

    private LocalDateTime fecha;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoVenta tipoVenta;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EstadoVenta estado;

    @Column(length = 100)
    private String clienteNombre;

    @Column(length = 20)
    private String telefono;

    @Column(length = 255)
    private String direccion;

    @Column(precision = 10, scale = 2)
    private BigDecimal valorDomicilio;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total;

    @Column(precision = 5, scale = 2)
    private BigDecimal descuentoPorcentaje;

    @Column(precision = 10, scale = 2)
    private BigDecimal descuentoValor;

    private LocalDateTime fechaAnulacion;

    @Column(length = 255)
    private String motivoAnulacion;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private FormaPago formaPago;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CondicionPago condicionPago;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal saldoPendiente;

    /**
     * Referencia al perfil del cliente (tabla clientes).
     * Presente en ventas fiadas y domicilios con cliente identificado.
     * Nullable: ventas locales contado y domicilios anónimos no tienen cliente.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cliente_id")
    private Cliente cliente;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private TurnoCaja turno;

    @OneToMany(mappedBy = "venta", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<VentaDetalle> detalles;

    @OneToOne(mappedBy = "venta", cascade = CascadeType.ALL, fetch = FetchType.LAZY, orphanRemoval = true)
    private VentaPagoDetalle pagoDetalle;

    @Column(nullable = false)
    private Boolean paraLlevar;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private CanalVenta canalVenta = CanalVenta.CAJA;

    /** Solo ventas de mesero: PENDIENTE hasta que la caja confirma el dinero. Null en ventas de caja. */
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private EstadoEntregaCaja estadoEntregaCaja;

    /**
     * Número del pedido dentro del turno (1, 2, 3…), el mismo que ven la caja, el
     * historial, el mesero y la comanda. Lo asigna registrarVenta con el turno bloqueado.
     */
    @Column(name = "numero_en_turno")
    private Integer numeroEnTurno;

    /** Clave que manda el frontend para no registrar dos veces el mismo pedido si se reintenta. */
    @Column(name = "clave_idempotencia", length = 64)
    private String claveIdempotencia;

    @PrePersist
    void asignarCanalPorDefecto() {
        if (canalVenta == null) {
            canalVenta = CanalVenta.CAJA;
        }
    }

}
