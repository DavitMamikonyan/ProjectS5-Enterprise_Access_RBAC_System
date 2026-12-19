package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.AuditLogResponse;
import com.ufar.rbac_system.entity.AuditLog;
import com.ufar.rbac_system.repository.AuditLogRepository;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String username, String action, String details) {
        auditLogRepository.save(new AuditLog(username, action, details));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAsCurrentUser(String action, String details) {
        auditLogRepository.save(new AuditLog(currentUsername(), action, details));
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> latest() {
        return auditLogRepository.findTop200ByOrderByCreatedAtDesc().stream()
                .map(log -> new AuditLogResponse(
                        log.getId(),
                        log.getCreatedAt(),
                        log.getUsername(),
                        log.getAction(),
                        log.getDetails()))
                .toList();
    }

    private String currentUsername() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return "anonymous";
        }
        return authentication.getName();
    }
}