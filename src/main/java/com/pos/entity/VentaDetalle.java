package com.pos.entity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;


@Entity
@Table(name = "venta_detalles")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VentaDetalle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private Venta venta;

    @ManyToOne(optional = false)
    private Producto producto;

    @Column(nullable = false)
    private Integer cantidad;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal precioUnitario;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(length = 255)
    private String observacion;

    /**
     * Fila de inventario del menú del día de la que se descontaron las porciones. Null si no
     * descontó nada (producto siempre disponible o sin conteo). Sin FK a propósito: el
     * inventario se borra al abrir otro turno y entonces ya no hay nada que devolver.
     */
    @Column(name = "inventario_id")
    private Long inventarioId;
}

