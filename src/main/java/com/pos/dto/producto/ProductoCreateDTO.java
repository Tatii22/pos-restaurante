package com.pos.dto.producto;

import java.math.BigDecimal;

import com.pos.entity.TipoVentaProducto;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ProductoCreateDTO {

    @NotBlank(message = "El nombre es obligatorio")
    @Size(max = 80, message = "El nombre no puede superar 80 caracteres")
    private String nombre;

    @NotNull(message = "El precio es obligatorio")
    @Positive(message = "El precio debe ser mayor a 0")
    @DecimalMax(value = "99999999", message = "El precio no puede superar $99.999.999")
    private BigDecimal precio;

    @NotNull(message = "El estado activo es obligatorio")
    private Boolean activo;

    @NotNull(message = "La categoría es obligatoria")
    private Long categoriaId;

    @NotNull(message = "El tipo de venta es obligatorio")
    private TipoVentaProducto tipoVenta;

    /** Menú del día: false = sin contar porciones (sopas). Si no llega, se cuentan. */
    private Boolean contarPorciones;
}
