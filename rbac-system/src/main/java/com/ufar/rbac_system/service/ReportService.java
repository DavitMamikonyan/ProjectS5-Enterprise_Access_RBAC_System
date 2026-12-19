package com.ufar.rbac_system.service;

import com.ufar.rbac_system.dto.ReportSummaryResponse;
import com.ufar.rbac_system.entity.Role;
import com.ufar.rbac_system.entity.User;
import com.ufar.rbac_system.repository.PermissionRepository;
import com.ufar.rbac_system.repository.RoleRepository;
import com.ufar.rbac_system.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class ReportService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;

    public ReportService(UserRepository userRepository,
                         RoleRepository roleRepository,
                         PermissionRepository permissionRepository) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
    }

    @Transactional(readOnly = true)
    public ReportSummaryResponse summary() {
        List<User> users = userRepository.findAll();
        long active = users.stream().filter(User::isActive).count();

        Map<String, Long> usersPerRole = new TreeMap<>();
        for (Role role : roleRepository.findAll()) {
            usersPerRole.put(role.getName(), 0L);
        }
        for (User user : users) {
            for (Role role : user.getRoles()) {
                usersPerRole.merge(role.getName(), 1L, Long::sum);
            }
        }

        return new ReportSummaryResponse(
                users.size(),
                active,
                users.size() - active,
                roleRepository.count(),
                permissionRepository.count(),
                usersPerRole);
    }
}