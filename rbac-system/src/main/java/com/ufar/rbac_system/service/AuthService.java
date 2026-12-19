package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.LoginRequest;
import com.ufar.rbac_system.dto.LoginResponse;
import com.ufar.rbac_system.dto.RegisterRequest;
import com.ufar.rbac_system.dto.UserResponse;
import com.ufar.rbac_system.entity.Role;
import com.ufar.rbac_system.entity.User;
import com.ufar.rbac_system.exception.DuplicateResourceException;
import com.ufar.rbac_system.exception.InvalidCredentialsException;
import com.ufar.rbac_system.repository.RoleRepository;
import com.ufar.rbac_system.repository.UserRepository;
import com.ufar.rbac_system.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.stream.Collectors;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    public AuthService(UserRepository userRepository,
                       RoleRepository roleRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       AuditService auditService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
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

        auditService.record(user.getUsername(), "USER_REGISTERED", "Self-registration");
        return toResponse(user);
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String username = request.username().trim();
        User user = userRepository.findByUsername(username).orElse(null);

        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            auditService.record(username, "LOGIN_FAILED", "Invalid username or password");
            throw new InvalidCredentialsException("Invalid username or password");
        }
        if (!user.isActive()) {
            auditService.record(username, "LOGIN_FAILED", "Account is deactivated");
            throw new InvalidCredentialsException("Account is deactivated");
        }

        auditService.record(username, "LOGIN_SUCCESS", null);
        String token = jwtService.generateToken(user.getUsername());
        return new LoginResponse(token, "Bearer", toResponse(user));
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