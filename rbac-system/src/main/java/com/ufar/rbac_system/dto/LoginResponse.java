package com.ufar.rbac_system.dto;

public record LoginResponse(String token, String tokenType, UserResponse user) {
}