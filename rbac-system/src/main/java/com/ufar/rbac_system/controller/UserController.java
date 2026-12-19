package com.ufar.rbac_system.controller;

import com.ufar.rbac_system.dto.CreateUserRequest;
import com.ufar.rbac_system.dto.UserActiveRequest;
import com.ufar.rbac_system.dto.UserResponse;
import com.ufar.rbac_system.dto.UserRolesRequest;
import com.ufar.rbac_system.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.ufar.rbac_system.dto.UpdateUserRequest;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('VIEW_USERS')")
    public List<UserResponse> listUsers() {
        return userService.listUsers();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('CREATE_USER')")
    public ResponseEntity<UserResponse> createUser(@RequestBody @Valid CreateUserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.createUser(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('UPDATE_USER')")
    public UserResponse updateUser(@PathVariable Long id, @RequestBody @Valid UpdateUserRequest request) {
        return userService.updateEmail(id, request);
    }

    @PutMapping("/{id}/roles")
    @PreAuthorize("hasAuthority('ASSIGN_ROLES')")
    public UserResponse setRoles(@PathVariable Long id, @RequestBody @Valid UserRolesRequest request) {
        return userService.setRoles(id, request);
    }

    @PatchMapping("/{id}/active")
    @PreAuthorize("hasAuthority('DEACTIVATE_USER')")
    public UserResponse setActive(@PathVariable Long id,
                                  @RequestBody @Valid UserActiveRequest request,
                                  Authentication authentication) {
        return userService.setActive(id, request.active(), authentication.getName());
    }

}