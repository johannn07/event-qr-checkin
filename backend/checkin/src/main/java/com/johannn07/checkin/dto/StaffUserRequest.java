package com.johannn07.checkin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Organizer creates a staff account. BCrypt only uses the first 72 bytes, hence the max. */
public record StaffUserRequest(
    @NotBlank @Pattern(regexp = "^[a-zA-Z0-9._-]{3,50}$",
        message = "3 to 50 letters, digits, dots, dashes or underscores") String username,
    @NotBlank @Size(max = 100, message = "Must be at most 100 characters") String name,
    @NotBlank @Size(min = 8, max = 72, message = "Must be 8 to 72 characters") String password,
    @NotBlank @Pattern(regexp = "^(STAFF|ORGANIZER)$", message = "Must be STAFF or ORGANIZER") String role
) {}
