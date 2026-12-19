package com.ufar.rbac_system.dto;

import java.util.List;

public record CurrentUserResponse(
        Long id,
        String username,
        String email,
        boolean active,
        List<String> roles,
        List<String> permissions
) {
}
