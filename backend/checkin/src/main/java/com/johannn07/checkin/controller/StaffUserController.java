package com.johannn07.checkin.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.johannn07.checkin.dto.StaffUserRequest;
import com.johannn07.checkin.dto.StaffUserResponse;
import com.johannn07.checkin.service.StaffUserService;

import jakarta.validation.Valid;

/** Organizer-only (see SecurityConfig). */
@RestController
@RequestMapping("/api/staff-users")
public class StaffUserController {
    private final StaffUserService staffUserService;

    public StaffUserController(StaffUserService staffUserService) {
        this.staffUserService = staffUserService;
    }

    @GetMapping
    public List<StaffUserResponse> list() {
        return staffUserService.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StaffUserResponse create(@Valid @RequestBody StaffUserRequest request, Authentication auth) {
        return staffUserService.create(request, auth.getName());
    }
}
