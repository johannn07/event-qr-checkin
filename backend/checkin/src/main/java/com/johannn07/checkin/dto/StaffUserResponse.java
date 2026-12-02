package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

public record StaffUserResponse(Long id, String username, String name, String role, OffsetDateTime createdAt) {}
