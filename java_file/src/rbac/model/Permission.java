package rbac.model;

import java.util.Objects;

public class Permission {

    private final String name;
    private final String description;

    public Permission(String name, String description) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Permission name must not be empty");
        }
        this.name = name.trim().toUpperCase();
        this.description = description;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Permission other = (Permission) o;
        return name.equals(other.name);
    }

    @Override
    public int hashCode() {
        return Objects.hash(name);
    }

    @Override
    public String toString() {
        return "Permission{name='" + name + "', description='" + description + "'}";
    }
}