package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.RoleRequest;
import com.ufar.rbac_system.dto.UpdateDescriptionRequest;
import com.ufar.rbac_system.entity.Role;
import com.ufar.rbac_system.exception.DuplicateResourceException;
import com.ufar.rbac_system.exception.ResourceNotFoundException;
import com.ufar.rbac_system.repository.PermissionRepository;
import com.ufar.rbac_system.repository.RoleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoleServiceTest {

    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PermissionRepository permissionRepository;
    @Mock
    private AuditService auditService;

    @InjectMocks
    private RoleService roleService;

    @Test
    void createRole_duplicateName_isRejected() {
        when(roleRepository.existsByName("AUDITOR")).thenReturn(true);

        assertThrows(DuplicateResourceException.class,
                () -> roleService.createRole(new RoleRequest("auditor", "Reads audit logs")));
        verify(roleRepository, never()).save(any());
    }

    @Test
    void createRole_success_normalizesNameAndAudits() {
        when(roleRepository.save(any(Role.class))).thenAnswer(invocation -> invocation.getArgument(0));

        roleService.createRole(new RoleRequest("  auditor  ", "Reads audit logs"));

        ArgumentCaptor<Role> saved = ArgumentCaptor.forClass(Role.class);
        verify(roleRepository).save(saved.capture());
        assertEquals("AUDITOR", saved.getValue().getName());
        assertEquals("Reads audit logs", saved.getValue().getDescription());
        verify(auditService).recordAsCurrentUser("ROLE_CREATED", "Created role AUDITOR");
    }

    @Test
    void updateDescription_success_changesDescriptionAndAudits() {
        Role manager = new Role("MANAGER", "Manages a team");
        when(roleRepository.findById(1L)).thenReturn(Optional.of(manager));

        roleService.updateDescription(1L, new UpdateDescriptionRequest("  New text  "));

        assertEquals("New text", manager.getDescription());
        verify(auditService).recordAsCurrentUser("ROLE_UPDATED", "Description of role MANAGER updated");
    }

    @Test
    void updateDescription_blank_isStoredAsNull() {
        Role manager = new Role("MANAGER", "Manages a team");
        when(roleRepository.findById(1L)).thenReturn(Optional.of(manager));

        roleService.updateDescription(1L, new UpdateDescriptionRequest("   "));

        assertNull(manager.getDescription());
    }

    @Test
    void updateDescription_unknownRole_isNotFound() {
        when(roleRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> roleService.updateDescription(99L, new UpdateDescriptionRequest("x")));
        verify(auditService, never()).recordAsCurrentUser(any(), any());
    }
}