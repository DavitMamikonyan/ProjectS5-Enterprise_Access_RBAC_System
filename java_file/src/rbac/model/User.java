package rbac.model;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

public class User {

    private final String username;
    private final String email;
    private String passwordHash;
    private boolean active = true;
    private final Set<Role> roles = new HashSet<>();

    public User(String username, String email, String passwordHash) {
        this.username = requireNotBlank(username, "Username");
        this.email = requireNotBlank(email, "Email");
        this.passwordHash = requireNotBlank(passwordHash, "Password hash");
    }

    private static String requireNotBlank(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " must not be empty");
        }
        return value.trim();
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public boolean isActive() {
        return active;
    }

    public void activate() {
        active = true;
    }

    public void deactivate() {
        active = false;
    }

    public boolean addRole(Role role) {
        if (role == null) {
            throw new IllegalArgumentException("Role must not be null");
        }
        return roles.add(role);
    }

    public boolean removeRole(Role role) {
        return roles.remove(role);
    }

    public boolean hasPermission(String permissionName) {
        if (!active) {
            return false;
        }
        return roles.stream().anyMatch(role -> role.hasPermission(permissionName));
    }

    public Set<Role> getRoles() {
        return Collections.unmodifiableSet(new HashSet<>(roles));
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        return username.equals(((User) o).username);
    }

    @Override
    public int hashCode() {
        return username.hashCode();
    }

    @Override
    public String toString() {
        return "User{username='" + username + "', active=" + active + ", roles=" + roles.size() + "}";
    }
}