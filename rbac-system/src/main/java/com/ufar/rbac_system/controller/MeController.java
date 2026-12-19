package com.ufar.rbac_system.controller;

import com.ufar.rbac_system.dto.CurrentUserResponse;
import com.ufar.rbac_system.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class MeController {

    private final UserService userService;

    public MeController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public CurrentUserResponse me(Authentication authentication) {
        return userService.currentUser(authentication.getName());
    }
}