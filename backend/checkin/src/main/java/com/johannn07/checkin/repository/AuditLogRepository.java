package com.johannn07.checkin.repository;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.johannn07.checkin.entity.AuditLog;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    // newest first; staff user and event are fetched in the same query (no N+1)
    @EntityGraph(attributePaths = {"staffUser", "event"})
    List<AuditLog> findAllByOrderByIdDesc(Pageable page);

    @EntityGraph(attributePaths = {"staffUser", "event"})
    List<AuditLog> findByEventIdOrderByIdDesc(Long eventId, Pageable page);
}
