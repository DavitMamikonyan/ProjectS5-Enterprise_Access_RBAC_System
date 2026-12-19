package rbac.model;

public class Main {

    public static void main(String[] args) {
        Permission p1 = new Permission("DELETE_USER", "Can delete users");
        Permission p2 = new Permission("VIEW_REPORTS", "Can view reports");
        Permission p3 = new Permission("delete_user", "Another description");

        System.out.println(p1);
        System.out.println(p2);

        System.out.println("p1 equals p3: " + p1.equals(p3));

        try {
            new Permission("  ", "Invalid");
        } catch (IllegalArgumentException e) {
            System.out.println("Error: " + e.getMessage());
        }

        Role hr = new Role("hr_manager", "Manages HR tasks");
        System.out.println("Added: " + hr.addPermission(p1));
        System.out.println("Added again: " + hr.addPermission(p1));
        hr.addPermission(p2);

        System.out.println("Size: " + hr.getPermissions().size());
        System.out.println("Has delete_user: " + hr.hasPermission("delete_user"));
        System.out.println("Has create_user: " + hr.hasPermission("CREATE_USER"));

        try {
            hr.getPermissions().add(new Permission("HACK", "Not allowed"));
        } catch (UnsupportedOperationException e) {
            System.out.println("Cannot modify from outside");
        }

        Role employee = new Role("employee", "Regular employee");
        employee.addPermission(new Permission("VIEW_OWN_PROFILE", "Can view own profile"));

        User aram = new User("aram", "aram@company.com", "hash123");
        aram.addRole(employee);
        aram.addRole(hr);

        System.out.println(aram);
        System.out.println("Has VIEW_OWN_PROFILE: " + aram.hasPermission("VIEW_OWN_PROFILE"));
        System.out.println("Has VIEW_REPORTS: " + aram.hasPermission("VIEW_REPORTS"));
        System.out.println("Has CREATE_USER: " + aram.hasPermission("CREATE_USER"));

        aram.deactivate();
        System.out.println("After deactivation, has VIEW_REPORTS: " + aram.hasPermission("VIEW_REPORTS"));
    }
}