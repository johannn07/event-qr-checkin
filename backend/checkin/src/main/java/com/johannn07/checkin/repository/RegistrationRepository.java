package com.johannn07.checkin.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.johannn07.checkin.entity.Registration;
import com.johannn07.checkin.entity.RegistrationStatus;

import jakarta.persistence.LockModeType;

public interface RegistrationRepository extends JpaRepository<Registration, Long> {
    boolean existsByEventIdAndEmailAndStatusNot(Long eventId, String email, RegistrationStatus status);
    long countByEventIdAndStatusIn(Long eventId, Collection<RegistrationStatus> statuses);
    Optional<Registration> findByTicketCode(String ticketCode);
    List<Registration> findByEventIdOrderByIdAsc(Long eventId);

    @Query("SELECT r.event.id FROM Registration r WHERE r.ticketCode = :code")
    Optional<Long> findEventIdByTicketCode(@Param("code") String code);

    /** People ahead of this one on the waitlist (waitlist order = id order). */
    long countByEventIdAndStatusAndIdLessThan(Long eventId, RegistrationStatus status, Long id);

    /** Rows of [eventId, status, count] for every event. */
    @Query("SELECT r.event.id, r.status, COUNT(r) FROM Registration r GROUP BY r.event.id, r.status")
    List<Object[]> countByEventAndStatus();

    /** Rows of [status, count] for one event. */
    @Query("SELECT r.status, COUNT(r) FROM Registration r WHERE r.event.id = :eventId GROUP BY r.status")
    List<Object[]> countByStatusForEvent(@Param("eventId") Long eventId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Registration r WHERE r.ticketCode = :code")
    Optional<Registration> findByTicketCodeForUpdate(@Param("code") String code);

    /** First person on the waitlist (lowest id), locked so two staff can't promote the same person. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Registration> findFirstByEventIdAndStatusOrderByIdAsc(Long eventId, RegistrationStatus status);
}
