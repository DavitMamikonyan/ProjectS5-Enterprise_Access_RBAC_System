package com.ufar.rbac_system.dto;

import jakarta.validation.constraints.NotNull;

import java.util.Set;

public record RolePermissionsRequest(@NotNull Set<String> permissions) {
}