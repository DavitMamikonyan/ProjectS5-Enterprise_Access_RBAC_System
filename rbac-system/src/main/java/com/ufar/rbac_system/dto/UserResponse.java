package com.ufar.rbac_system.dto;

import java.util.Set;

public record UserResponse(Long id, String username, String email, boolean active, Set<String> roles) {
}