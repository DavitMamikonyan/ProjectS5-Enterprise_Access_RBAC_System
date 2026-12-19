package com.ufar.rbac_system.controller;

import com.ufar.rbac_system.dto.RolePermissionsRequest;
import com.ufar.rbac_system.dto.RoleRequest;
import com.ufar.rbac_system.dto.RoleResponse;
import com.ufar.rbac_system.service.RoleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.ufar.rbac_system.dto.UpdateDescriptionRequest;

import java.util.List;

@RestController
@RequestMapping("/api/roles")
public class RoleController {

    private final RoleService roleService;

    public RoleController(RoleService roleService) {
        this.roleService = roleService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('VIEW_ROLES')")
    public List<RoleResponse> list() {
        return roleService.listRoles();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('MANAGE_ROLES')")
    public ResponseEntity<RoleResponse> create(@RequestBody @Valid RoleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(roleService.createRole(request));
    }

    @PutMapping("/{id}/permissions")
    @PreAuthorize("hasAuthority('ASSIGN_PERMISSIONS')")
    public RoleResponse setPermissions(@PathVariable Long id,
                                       @RequestBody @Valid RolePermissionsRequest request) {
        return roleService.setPermissions(id, request);
    }
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('MANAGE_ROLES')")
    public RoleResponse updateDescription(@PathVariable Long id,
                                          @RequestBody @Valid UpdateDescriptionRequest request) {
        return roleService.updateDescription(id, request);
    }
}