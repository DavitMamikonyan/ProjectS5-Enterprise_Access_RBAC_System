package com.ufar.rbac_system.dto;

import java.util.List;

public record RoleResponse(Long id, String name, String description, List<String> permissions) {
}