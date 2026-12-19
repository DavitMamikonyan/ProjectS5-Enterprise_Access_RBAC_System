package com.ufar.rbac_system.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RoleRequest(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 255) String description
) {
}