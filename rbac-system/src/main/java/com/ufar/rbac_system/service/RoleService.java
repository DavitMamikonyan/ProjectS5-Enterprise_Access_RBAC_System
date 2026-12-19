package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.RolePermissionsRequest;
import com.ufar.rbac_system.dto.RoleRequest;
import com.ufar.rbac_system.dto.RoleResponse;
import com.ufar.rbac_system.entity.Permission;
import com.ufar.rbac_system.entity.Role;
import com.ufar.rbac_system.exception.DuplicateResourceException;
import com.ufar.rbac_system.exception.ResourceNotFoundException;
import com.ufar.rbac_system.repository.PermissionRepository;
import com.ufar.rbac_system.repository.RoleRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.ufar.rbac_system.dto.UpdateDescriptionRequest;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class RoleService {

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final AuditService auditService;

    public RoleService(RoleRepository roleRepository,
                       PermissionRepository permissionRepository,
                       AuditService auditService) {
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<RoleResponse> listRoles() {
        return roleRepository.findAll().stream()
                .map(this::toResponse)
                .sorted(Comparator.comparing(RoleResponse::name))
                .toList();
    }

    @Transactional
    public RoleResponse createRole(RoleRequest request) {
        String name = request.name().trim().toUpperCase();
        if (roleRepository.existsByName(name)) {
            throw new DuplicateResourceException("Role already exists");
        }
        Role role = roleRepository.save(new Role(name, request.description()));

        auditService.recordAsCurrentUser("ROLE_CREATED", "Created role " + name);
        return toResponse(role);
    }

    @Transactional
    public RoleResponse setPermissions(Long roleId, RolePermissionsRequest request) {
        Role role = roleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found"));

        Set<Permission> wanted = new HashSet<>();
        for (String name : request.permissions()) {
            Permission permission = permissionRepository.findByName(name.trim().toUpperCase())
                    .orElseThrow(() -> new ResourceNotFoundException("Permission not found: " + name));
            wanted.add(permission);
        }

        for (Permission current : role.getPermissions()) {
            if (!wanted.contains(current)) {
                role.removePermission(current);
            }
        }
        for (Permission permission : wanted) {
            role.addPermission(permission);
        }

        String permissionNames = wanted.stream()
                .map(Permission::getName)
                .sorted()
                .collect(Collectors.joining(", "));
        auditService.recordAsCurrentUser("PERMISSIONS_ASSIGNED",
                "Permissions of role " + role.getName() + " set to [" + permissionNames + "]");
        return toResponse(role);
    }

    @Transactional
    public RoleResponse updateDescription(Long roleId, UpdateDescriptionRequest request) {
        Role role = roleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found"));

        String newDescription = request.description() == null || request.description().isBlank()
                ? null
                : request.description().trim();

        role.setDescription(newDescription);

        auditService.recordAsCurrentUser("ROLE_UPDATED",
                "Description of role " + role.getName() + " updated");
        return toResponse(role);
    }

    private RoleResponse toResponse(Role role) {
        List<String> permissions = role.getPermissions().stream()
                .map(Permission::getName)
                .sorted()
                .toList();
        return new RoleResponse(role.getId(), role.getName(), role.getDescription(), permissions);
    }
}