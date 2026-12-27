package com.pos.dto.menu;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/** Todos los platos que la caja eligió para el menú del día. */
public record ArmarMenuDTO(
        @NotEmpty(message = "Elige al menos un plato para el menú de hoy")
        List<@Valid @NotNull Plato> platos
) {

    /** {@code porciones} no aplica a los platos sin conteo (sopas). */
    public record Plato(
            @NotNull(message = "Falta el plato")
            Long productoId,

            @Min(value = 1, message = "Las porciones deben ser al menos 1")
            @Max(value = 9999, message = "Las porciones no pueden pasar de 9999")
            Integer porciones
    ) {}
}
