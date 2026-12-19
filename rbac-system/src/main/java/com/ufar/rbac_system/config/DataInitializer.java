package com.ufar.rbac_system.config;

import com.ufar.rbac_system.entity.Permission;
import com.ufar.rbac_system.entity.Role;
import com.ufar.rbac_system.entity.User;
import com.ufar.rbac_system.repository.PermissionRepository;
import com.ufar.rbac_system.repository.RoleRepository;
import com.ufar.rbac_system.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Map<String, String> PERMISSIONS = new LinkedHashMap<>();

    static {
        PERMISSIONS.put("VIEW_OWN_PROFILE", "Can view own profile");
        PERMISSIONS.put("VIEW_USERS", "Can view users");
        PERMISSIONS.put("CREATE_USER", "Can create users");
        PERMISSIONS.put("UPDATE_USER", "Can update users");
        PERMISSIONS.put("DEACTIVATE_USER", "Can deactivate users");
        PERMISSIONS.put("VIEW_ROLES", "Can view roles");
        PERMISSIONS.put("MANAGE_ROLES", "Can create, update and delete roles");
        PERMISSIONS.put("VIEW_PERMISSIONS", "Can view permissions");
        PERMISSIONS.put("MANAGE_PERMISSIONS", "Can create, update and delete permissions");
        PERMISSIONS.put("ASSIGN_ROLES", "Can assign roles to users");
        PERMISSIONS.put("ASSIGN_PERMISSIONS", "Can assign permissions to roles");
        PERMISSIONS.put("VIEW_AUDIT_LOGS", "Can view audit logs");
    }

    private final PermissionRepository permissionRepository;
    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String seedPassword;

    public DataInitializer(PermissionRepository permissionRepository,
                           RoleRepository roleRepository,
                           UserRepository userRepository,
                           PasswordEncoder passwordEncoder,
                           @Value("${app.seed.password}") String seedPassword) {
        this.permissionRepository = permissionRepository;
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.seedPassword = seedPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        Map<String, Permission> permissions = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : PERMISSIONS.entrySet()) {
            permissions.put(entry.getKey(), findOrCreatePermission(entry.getKey(), entry.getValue()));
        }

        Role admin = findOrCreateRole("ADMIN", "System administrator");
        Role employee = findOrCreateRole("EMPLOYEE", "Regular employee");

        for (Permission permission : permissions.values()) {
            admin.addPermission(permission);
        }
        employee.addPermission(permissions.get("VIEW_OWN_PROFILE"));

        createUserIfMissing("admin", "admin@company.com", admin, true);
        createUserIfMissing("employee", "employee@company.com", employee, true);
        createUserIfMissing("inactive_user", "inactive@company.com", employee, false);
    }

    private Permission findOrCreatePermission(String name, String description) {
        return permissionRepository.findByName(name)
                .orElseGet(() -> permissionRepository.save(new Permission(name, description)));
    }

    private Role findOrCreateRole(String name, String description) {
        return roleRepository.findByName(name)
                .orElseGet(() -> roleRepository.save(new Role(name, description)));
    }

    private void createUserIfMissing(String username, String email, Role role, boolean active) {
        if (userRepository.existsByUsername(username)) {
            return;
        }
        User user = new User(username, email, passwordEncoder.encode(seedPassword));
        user.addRole(role);
        if (!active) {
            user.deactivate();
        }
        userRepository.save(user);
    }
}