package com.johannn07.checkin.service;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.johannn07.checkin.dto.AuditLogResponse;
import com.johannn07.checkin.entity.AuditAction;
import com.johannn07.checkin.entity.AuditLog;
import com.johannn07.checkin.entity.Event;
import com.johannn07.checkin.entity.StaffUser;
import com.johannn07.checkin.repository.AuditLogRepository;

/**
 * Writes and reads the audit log. record(...) joins the caller's transaction, so the log entry
 * is saved only if the action itself commits (a check-in that loses a race leaves no entry).
 */
@Service
public class AuditService {
    private static final int MAX_ROWS = 500;

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    /** staffUser null = done by the attendee. event null = not tied to an event (e.g. STAFF_CREATED). */
    @Transactional
    public void record(AuditAction action, StaffUser staffUser, Event event, Long targetId, String details) {
        AuditLog log = new AuditLog();
        log.setAction(action);
        log.setStaffUser(staffUser);
        log.setEvent(event);
        log.setTargetId(targetId);
        log.setDetails(details);
        auditLogRepository.save(log);
    }

    /** Newest first, optionally for one event. */
    @Transactional(readOnly = true)
    public List<AuditLogResponse> list(Long eventId, int limit) {
        var page = PageRequest.of(0, Math.clamp(limit, 1, MAX_ROWS));
        var rows = eventId != null
            ? auditLogRepository.findByEventIdOrderByIdDesc(eventId, page)
            : auditLogRepository.findAllByOrderByIdDesc(page);
        return rows.stream()
            .map(log -> new AuditLogResponse(
                log.getId(),
                log.getCreatedAt(),
                log.getStaffUser() != null ? log.getStaffUser().getUsername() : null,
                log.getStaffUser() != null ? log.getStaffUser().getRole() : null,
                log.getAction(),
                log.getEvent() != null ? log.getEvent().getId() : null,
                log.getEvent() != null ? log.getEvent().getName() : null,
                log.getTargetId(),
                log.getDetails()))
            .toList();
    }
}
