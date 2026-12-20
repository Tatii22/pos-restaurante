package com.pos.dto.mesero;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record LoginMeseroDTO(
        @NotNull(message = "Selecciona tu nombre")
        Long usuarioId,
        @NotBlank(message = "Ingresa tu PIN")
        @Pattern(regexp = "\\d{4}", message = "El PIN tiene 4 dígitos")
        String pin
) {
}
