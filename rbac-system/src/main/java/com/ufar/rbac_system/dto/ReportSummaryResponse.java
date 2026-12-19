package com.ufar.rbac_system.dto;

import java.util.Map;

public record ReportSummaryResponse(
        long totalUsers,
        long activeUsers,
        long inactiveUsers,
        long totalRoles,
        long totalPermissions,
        Map<String, Long> usersPerRole
) {
}