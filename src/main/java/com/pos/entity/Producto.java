package com.pos.entity;

import org.hibernate.annotations.ColumnDefault;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "productos")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Producto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nombre;

    @Column(length = 255)
    private String descripcion;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal precio;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "categoria_id", nullable = false)
    private Categoria categoria;

    @Column(nullable = false)
    @Builder.Default
    private Boolean activo = true;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoVentaProducto tipoVenta;

    /**
     * Solo aplica al menú del día. En false (p. ej. sopas) la caja lo elige al abrir
     * el día sin indicar porciones: se vende sin límite y no descuenta inventario.
     */
    @Column(nullable = false)
    @ColumnDefault("true")
    @Builder.Default
    private Boolean contarPorciones = true;

    /** contarPorciones con null tratado como true (filas anteriores a la columna). */
    public boolean cuentaPorciones() {
        return !Boolean.FALSE.equals(contarPorciones);
    }
}
