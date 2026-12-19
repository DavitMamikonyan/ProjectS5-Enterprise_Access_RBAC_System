package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.CreateUserRequest;
import com.ufar.rbac_system.dto.UpdateUserRequest;
import com.ufar.rbac_system.entity.Role;
import com.ufar.rbac_system.entity.User;
import com.ufar.rbac_system.exception.DuplicateResourceException;
import com.ufar.rbac_system.exception.ResourceNotFoundException;
import com.ufar.rbac_system.repository.RoleRepository;
import com.ufar.rbac_system.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private AuditService auditService;

    @InjectMocks
    private UserService userService;

    private User userWithId(Long id, String username, String email) {
        User user = new User(username, email, "hash");
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    @Test
    void createUser_duplicateUsername_isRejected() {
        when(userRepository.existsByUsername("alice")).thenReturn(true);
        CreateUserRequest request = new CreateUserRequest("alice", "alice@test.com", "password123");

        assertThrows(DuplicateResourceException.class, () -> userService.createUser(request));
        verify(userRepository, never()).save(any());
    }

    @Test
    void createUser_duplicateEmail_isRejected() {
        when(userRepository.existsByEmail("alice@test.com")).thenReturn(true);
        CreateUserRequest request = new CreateUserRequest("alice", "alice@test.com", "password123");

        assertThrows(DuplicateResourceException.class, () -> userService.createUser(request));
        verify(userRepository, never()).save(any());
    }

    @Test
    void createUser_success_hashesPasswordAndAssignsEmployeeRole() {
        Role employee = new Role("EMPLOYEE", "Regular employee");
        when(roleRepository.findByName("EMPLOYEE")).thenReturn(Optional.of(employee));
        when(passwordEncoder.encode("password123")).thenReturn("hashed-value");
        CreateUserRequest request = new CreateUserRequest("alice", "alice@test.com", "password123");

        userService.createUser(request);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertEquals("hashed-value", saved.getValue().getPasswordHash());
        assertTrue(saved.getValue().getRoles().contains(employee));
        verify(auditService).recordAsCurrentUser("USER_CREATED", "Created user alice");
    }

    @Test
    void setActive_ownAccount_isRejected() {
        User admin = userWithId(1L, "admin", "admin@test.com");
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        assertThrows(IllegalArgumentException.class, () -> userService.setActive(1L, false, "admin"));
        assertTrue(admin.isActive());
        verify(auditService, never()).recordAsCurrentUser(any(), any());
    }

    @Test
    void setActive_otherUser_isDeactivatedAndAudited() {
        User carol = userWithId(2L, "carol", "carol@test.com");
        when(userRepository.findById(2L)).thenReturn(Optional.of(carol));

        userService.setActive(2L, false, "admin");

        assertFalse(carol.isActive());
        verify(auditService).recordAsCurrentUser("USER_DEACTIVATED", "User carol");
    }

    @Test
    void updateEmail_success_changesEmailAndAudits() {
        User carol = userWithId(2L, "carol", "carol@test.com");
        when(userRepository.findById(2L)).thenReturn(Optional.of(carol));

        userService.updateEmail(2L, new UpdateUserRequest("  new@test.com  "));

        assertEquals("new@test.com", carol.getEmail());
        verify(auditService).recordAsCurrentUser("USER_UPDATED",
                "Email of carol changed from carol@test.com to new@test.com");
    }

    @Test
    void updateEmail_emailOfAnotherUser_isRejected() {
        User carol = userWithId(2L, "carol", "carol@test.com");
        when(userRepository.findById(2L)).thenReturn(Optional.of(carol));
        when(userRepository.existsByEmail("taken@test.com")).thenReturn(true);

        assertThrows(DuplicateResourceException.class,
                () -> userService.updateEmail(2L, new UpdateUserRequest("taken@test.com")));
        assertEquals("carol@test.com", carol.getEmail());
    }

    @Test
    void updateEmail_unknownUser_isNotFound() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> userService.updateEmail(99L, new UpdateUserRequest("new@test.com")));
    }
}