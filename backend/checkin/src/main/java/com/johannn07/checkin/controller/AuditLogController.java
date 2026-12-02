package com.johannn07.checkin.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.johannn07.checkin.dto.AuditLogResponse;
import com.johannn07.checkin.service.AuditService;

/** Organizer-only (see SecurityConfig): who did what, and when. */
@RestController
@RequestMapping("/api/audit-logs")
public class AuditLogController {
    private final AuditService auditService;

    public AuditLogController(AuditService auditService) {
        this.auditService = auditService;
    }

    @GetMapping
    public List<AuditLogResponse> list(@RequestParam(required = false) Long eventId,
            @RequestParam(defaultValue = "200") int limit) {
        return auditService.list(eventId, limit);
    }
}
