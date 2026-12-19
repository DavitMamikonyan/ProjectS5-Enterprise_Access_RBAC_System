package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.CreateUserRequest;
import com.ufar.rbac_system.dto.UserResponse;
import com.ufar.rbac_system.dto.UserRolesRequest;
import com.ufar.rbac_system.entity.Role;
import com.ufar.rbac_system.entity.User;
import com.ufar.rbac_system.exception.DuplicateResourceException;
import com.ufar.rbac_system.exception.ResourceNotFoundException;
import com.ufar.rbac_system.repository.RoleRepository;
import com.ufar.rbac_system.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.ufar.rbac_system.dto.CurrentUserResponse;
import com.ufar.rbac_system.entity.Permission;
import com.ufar.rbac_system.dto.UpdateUserRequest;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public UserService(UserRepository userRepository,
                       RoleRepository roleRepository,
                       PasswordEncoder passwordEncoder,
                       AuditService auditService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers() {
        return userRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        String username = request.username().trim();
        String email = request.email().trim();

        if (userRepository.existsByUsername(username)) {
            throw new DuplicateResourceException("Username already taken");
        }
        if (userRepository.existsByEmail(email)) {
            throw new DuplicateResourceException("Email already registered");
        }

        Role employee = roleRepository.findByName("EMPLOYEE")
                .orElseThrow(() -> new IllegalStateException("Default role EMPLOYEE is missing"));

        User user = new User(username, email, passwordEncoder.encode(request.password()));
        user.addRole(employee);
        userRepository.save(user);

        auditService.recordAsCurrentUser("USER_CREATED", "Created user " + username);
        return toResponse(user);
    }

    @Transactional
    public UserResponse setRoles(Long userId, UserRolesRequest request) {
        User user = findUser(userId);

        Set<Role> wanted = new HashSet<>();
        for (String name : request.roles()) {
            Role role = roleRepository.findByName(name.trim().toUpperCase())
                    .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + name));
            wanted.add(role);
        }

        for (Role current : user.getRoles()) {
            if (!wanted.contains(current)) {
                user.removeRole(current);
            }
        }
        for (Role role : wanted) {
            user.addRole(role);
        }

        String roleNames = wanted.stream()
                .map(Role::getName)
                .sorted()
                .collect(Collectors.joining(", "));
        auditService.recordAsCurrentUser("ROLES_ASSIGNED",
                "Roles of " + user.getUsername() + " set to [" + roleNames + "]");
        return toResponse(user);
    }

    @Transactional
    public UserResponse setActive(Long userId, boolean active, String currentUsername) {
        User user = findUser(userId);

        if (!active && user.getUsername().equals(currentUsername)) {
            throw new IllegalArgumentException("You cannot deactivate your own account");
        }

        if (active) {
            user.activate();
        } else {
            user.deactivate();
        }

        auditService.recordAsCurrentUser(
                active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
                "User " + user.getUsername());
        return toResponse(user);
    }

    @Transactional
    public UserResponse updateEmail(Long userId, UpdateUserRequest request) {
        User user = findUser(userId);

        String newEmail = request.email().trim();
        String oldEmail = user.getEmail();

        if (!newEmail.equalsIgnoreCase(oldEmail) && userRepository.existsByEmail(newEmail)) {
            throw new DuplicateResourceException("Email already registered");
        }

        user.setEmail(newEmail);

        auditService.recordAsCurrentUser("USER_UPDATED",
                "Email of " + user.getUsername() + " changed from " + oldEmail + " to " + newEmail);
        return toResponse(user);
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    @Transactional(readOnly = true)
    public CurrentUserResponse currentUser(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        List<String> roles = user.getRoles().stream()
                .map(Role::getName)
                .sorted()
                .toList();

        List<String> permissions = user.getRoles().stream()
                .flatMap(role -> role.getPermissions().stream())
                .map(Permission::getName)
                .distinct()
                .sorted()
                .toList();

        return new CurrentUserResponse(
                user.getId(), user.getUsername(), user.getEmail(), user.isActive(), roles, permissions);
    }

    private UserResponse toResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.isActive(),
                user.getRoles().stream().map(Role::getName).collect(Collectors.toSet())
        );
    }


}