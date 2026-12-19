package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.PermissionRequest;
import com.ufar.rbac_system.dto.UpdateDescriptionRequest;
import com.ufar.rbac_system.entity.Permission;
import com.ufar.rbac_system.exception.DuplicateResourceException;
import com.ufar.rbac_system.exception.ResourceNotFoundException;
import com.ufar.rbac_system.repository.PermissionRepository;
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
class PermissionServiceTest {

    @Mock
    private PermissionRepository permissionRepository;
    @Mock
    private AuditService auditService;

    @InjectMocks
    private PermissionService permissionService;

    @Test
    void createPermission_duplicateName_isRejected() {
        when(permissionRepository.existsByName("EXPORT_REPORTS")).thenReturn(true);

        assertThrows(DuplicateResourceException.class,
                () -> permissionService.createPermission(new PermissionRequest("export_reports", "Exports reports")));
        verify(permissionRepository, never()).save(any());
    }

    @Test
    void createPermission_success_normalizesNameAndAudits() {
        when(permissionRepository.save(any(Permission.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        permissionService.createPermission(new PermissionRequest("  export_reports  ", "Exports reports"));

        ArgumentCaptor<Permission> saved = ArgumentCaptor.forClass(Permission.class);
        verify(permissionRepository).save(saved.capture());
        assertEquals("EXPORT_REPORTS", saved.getValue().getName());
        assertEquals("Exports reports", saved.getValue().getDescription());
        verify(auditService).recordAsCurrentUser("PERMISSION_CREATED", "Created permission EXPORT_REPORTS");
    }

    @Test
    void updateDescription_success_changesDescriptionAndAudits() {
        Permission viewReports = new Permission("VIEW_REPORTS", "Can view reports");
        when(permissionRepository.findById(1L)).thenReturn(Optional.of(viewReports));

        permissionService.updateDescription(1L, new UpdateDescriptionRequest("  New text  "));

        assertEquals("New text", viewReports.getDescription());
        verify(auditService).recordAsCurrentUser("PERMISSION_UPDATED",
                "Description of permission VIEW_REPORTS updated");
    }

    @Test
    void updateDescription_blank_isStoredAsNull() {
        Permission viewReports = new Permission("VIEW_REPORTS", "Can view reports");
        when(permissionRepository.findById(1L)).thenReturn(Optional.of(viewReports));

        permissionService.updateDescription(1L, new UpdateDescriptionRequest("   "));

        assertNull(viewReports.getDescription());
    }

    @Test
    void updateDescription_unknownPermission_isNotFound() {
        when(permissionRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> permissionService.updateDescription(99L, new UpdateDescriptionRequest("x")));
        verify(auditService, never()).recordAsCurrentUser(any(), any());
    }
}