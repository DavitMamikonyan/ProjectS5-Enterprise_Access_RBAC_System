package com.ufar.rbac_system.dto;

import jakarta.validation.constraints.Size;

public record UpdateDescriptionRequest(
        @Size(max = 255) String description
) {
}