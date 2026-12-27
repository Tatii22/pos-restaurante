package com.pos.dto.gastoAdmin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;


public record TipoGastoCreateDTO(
        @NotBlank(message = "El nombre del tipo de gasto es obligatorio")
        @Size(max = 50, message = "El nombre no puede superar 50 caracteres")
        String nombre
) {}
