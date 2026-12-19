package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.PermissionRequest;
import com.ufar.rbac_system.dto.PermissionResponse;
import com.ufar.rbac_system.entity.Permission;
import com.ufar.rbac_system.exception.DuplicateResourceException;
import com.ufar.rbac_system.repository.PermissionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.ufar.rbac_system.dto.UpdateDescriptionRequest;
import com.ufar.rbac_system.exception.ResourceNotFoundException;

import java.util.Comparator;
import java.util.List;

@Service
public class PermissionService {

    private final PermissionRepository permissionRepository;
    private final AuditService auditService;

    public PermissionService(PermissionRepository permissionRepository, AuditService auditService) {
        this.permissionRepository = permissionRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<PermissionResponse> listPermissions() {
        return permissionRepository.findAll().stream()
                .map(this::toResponse)
                .sorted(Comparator.comparing(PermissionResponse::name))
                .toList();
    }

    @Transactional
    public PermissionResponse createPermission(PermissionRequest request) {
        String name = request.name().trim().toUpperCase();
        if (permissionRepository.existsByName(name)) {
            throw new DuplicateResourceException("Permission already exists");
        }
        Permission permission = permissionRepository.save(new Permission(name, request.description()));

        auditService.recordAsCurrentUser("PERMISSION_CREATED", "Created permission " + name);
        return toResponse(permission);
    }

    @Transactional
    public PermissionResponse updateDescription(Long permissionId, UpdateDescriptionRequest request) {
        Permission permission = permissionRepository.findById(permissionId)
                .orElseThrow(() -> new ResourceNotFoundException("Permission not found"));

        String newDescription = request.description() == null || request.description().isBlank()
                ? null
                : request.description().trim();

        permission.setDescription(newDescription);

        auditService.recordAsCurrentUser("PERMISSION_UPDATED",
                "Description of permission " + permission.getName() + " updated");
        return toResponse(permission);
    }

    private PermissionResponse toResponse(Permission permission) {
        return new PermissionResponse(permission.getId(), permission.getName(), permission.getDescription());
    }
}