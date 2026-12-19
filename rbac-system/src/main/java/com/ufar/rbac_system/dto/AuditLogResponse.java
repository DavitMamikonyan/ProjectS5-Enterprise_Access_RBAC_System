package com.ufar.rbac_system.dto;

import java.time.Instant;

public record AuditLogResponse(Long id, Instant createdAt, String username, String action, String details) {
}