package com.johannn07.checkin.service;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Objects;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.johannn07.checkin.dto.DashboardEventResponse;
import com.johannn07.checkin.dto.EventRequest;
import com.johannn07.checkin.dto.EventResponse;
import com.johannn07.checkin.entity.AuditAction;
import com.johannn07.checkin.entity.Event;
import com.johannn07.checkin.entity.EventStatus;
import com.johannn07.checkin.entity.RegistrationStatus;
import com.johannn07.checkin.repository.EventRepository;
import com.johannn07.checkin.repository.RegistrationRepository;
import com.johannn07.checkin.repository.StaffUserRepository;

@Service
public class EventService {
    private static final DateTimeFormatter AUDIT_TIME =
        DateTimeFormatter.ofPattern("MMM d, yyyy h:mm a").withZone(EventTimes.MANILA);

    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final StaffUserRepository staffUserRepository;
    private final AuditService auditService;
    private final boolean eventDayOnly;

    public EventService(EventRepository eventRepository, RegistrationRepository registrationRepository,
            StaffUserRepository staffUserRepository, AuditService auditService,
            @Value("${app.checkin.event-day-only:true}") boolean eventDayOnly) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.staffUserRepository = staffUserRepository;
        this.auditService = auditService;
        this.eventDayOnly = eventDayOnly;
    }

    /** Registration counts for one event, by status. */
    private record Counts(Map<RegistrationStatus, Long> byStatus) {
        long of(RegistrationStatus status) {
            return byStatus.getOrDefault(status, 0L);
        }

        /** Confirmed + checked in: what counts toward capacity. */
        long holdingSpot() {
            return of(RegistrationStatus.CONFIRMED) + of(RegistrationStatus.CHECKED_IN);
        }
    }

    /** Attendees only see Published events. Upcoming first (soonest first), then ended (most recent first). */
    @Transactional(readOnly = true)
    public List<EventResponse> listPublishedEvents() {
        var counts = countsByEvent();
        return eventRepository.findByStatus(EventStatus.PUBLISHED).stream()
            .map(event -> toResponse(event, counts.getOrDefault(event.getId(), emptyCounts())))
            .sorted(Comparator.comparing(EventResponse::ended)
                .thenComparing((a, b) -> a.ended()
                    ? b.startsAt().compareTo(a.startsAt())
                    : a.startsAt().compareTo(b.startsAt())))
            .toList();
    }

    /** A Draft event is hidden from attendees (404), but staff can open it. */
    @Transactional(readOnly = true)
    public EventResponse getEvent(Long id, boolean staff) {
        var event = eventRepository.findById(id)
            .filter(e -> staff || e.getStatus() != EventStatus.DRAFT)
            .orElseThrow(() -> eventNotFound(id));
        return toResponse(event, countsFor(event.getId()));
    }

    @Transactional
    public EventResponse createEvent(EventRequest request, String staffUsername) {
        validateTimes(request);
        Event event = new Event();
        apply(event, request);
        eventRepository.save(event);
        auditService.record(AuditAction.EVENT_CREATED, staffUserRepository.findByUsername(staffUsername).orElse(null),
            event, event.getId(), "Created \"" + event.getName() + "\" (" + event.getStatus() + ", capacity "
                + event.getCapacity() + ", " + AUDIT_TIME.format(event.getStartsAt()) + ")");
        return toResponse(event, emptyCounts());
    }

    /**
     * Edits an event. The event row is locked so a registration can't sneak in
     * between the capacity check and the save.
     */
    @Transactional
    public EventResponse updateEvent(Long id, EventRequest request, String staffUsername) {
        validateTimes(request);
        var event = eventRepository.findByIdForUpdate(id).orElseThrow(() -> eventNotFound(id));

        var counts = countsFor(id);
        long taken = counts.holdingSpot();
        if (request.capacity() < taken) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Capacity can't be lower than " + taken + ": that many people are already registered (confirmed or checked in)");
        }

        String changes = describeChanges(event, request);
        apply(event, request);
        auditService.record(AuditAction.EVENT_UPDATED, staffUserRepository.findByUsername(staffUsername).orElse(null),
            event, event.getId(), changes);
        return toResponse(event, counts);
    }

    /** "capacity 30 → 40; status DRAFT → PUBLISHED" for the audit log (before the request is applied). */
    private static String describeChanges(Event event, EventRequest request) {
        var changes = new ArrayList<String>();
        diff(changes, "title", event.getName(), request.name().trim());
        diff(changes, "venue", event.getVenue(), blankToNull(request.venue()));
        diff(changes, "starts", time(event.getStartsAt()), time(request.startsAt()));
        diff(changes, "ends", time(event.getEndsAt()), time(request.endsAt()));
        diff(changes, "capacity", event.getCapacity(), request.capacity());
        diff(changes, "status", event.getStatus(), request.status());
        if (!Objects.equals(event.getDescription(), blankToNull(request.description()))) {
            changes.add("description edited");
        }
        return changes.isEmpty() ? "Saved with no changes" : String.join("; ", changes);
    }

    private static void diff(ArrayList<String> changes, String field, Object before, Object after) {
        if (!Objects.equals(before, after)) {
            changes.add(field + " " + (before == null ? "(none)" : before) + " → " + (after == null ? "(none)" : after));
        }
    }

    private static String time(OffsetDateTime time) {
        return time != null ? AUDIT_TIME.format(time) : null;
    }

    /** Every event with full counts, for the staff dashboard and the check-in screen. */
    @Transactional(readOnly = true)
    public List<DashboardEventResponse> dashboard() {
        var counts = countsByEvent();
        return eventRepository.findAll().stream()
            .map(event -> toDashboard(event, counts.getOrDefault(event.getId(), emptyCounts())))
            .sorted(Comparator.comparing(DashboardEventResponse::ended)
                .thenComparing((a, b) -> a.ended()
                    ? b.startsAt().compareTo(a.startsAt())
                    : a.startsAt().compareTo(b.startsAt())))
            .toList();
    }

    @Transactional(readOnly = true)
    public DashboardEventResponse dashboardEvent(Long id) {
        var event = eventRepository.findById(id).orElseThrow(() -> eventNotFound(id));
        return toDashboard(event, countsFor(id));
    }

    private void validateTimes(EventRequest request) {
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "End time must be after the start time");
        }
    }

    private void apply(Event event, EventRequest request) {
        event.setName(request.name().trim());
        event.setDescription(blankToNull(request.description()));
        event.setVenue(blankToNull(request.venue()));
        event.setStartsAt(request.startsAt());
        event.setEndsAt(request.endsAt());
        event.setCapacity(request.capacity());
        event.setStatus(request.status());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private Counts countsFor(Long eventId) {
        var counts = emptyCounts();
        for (Object[] row : registrationRepository.countByStatusForEvent(eventId)) {
            counts.byStatus().put((RegistrationStatus) row[0], (Long) row[1]);
        }
        return counts;
    }

    private Map<Long, Counts> countsByEvent() {
        Map<Long, Counts> result = new HashMap<>();
        for (Object[] row : registrationRepository.countByEventAndStatus()) {
            result.computeIfAbsent((Long) row[0], k -> emptyCounts())
                .byStatus().put((RegistrationStatus) row[1], (Long) row[2]);
        }
        return result;
    }

    private static Counts emptyCounts() {
        return new Counts(new EnumMap<>(RegistrationStatus.class));
    }

    private static ResponseStatusException eventNotFound(Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Event with id: " + id + " not found");
    }

    private boolean checkinOpen(Event event) {
        return !eventDayOnly || EventTimes.isEventDay(event, EventTimes.today());
    }

    private EventResponse toResponse(Event event, Counts counts) {
        long registered = counts.holdingSpot();
        return new EventResponse(
            event.getId(),
            event.getName(),
            event.getDescription(),
            event.getVenue(),
            event.getStartsAt(),
            event.getEndsAt(),
            event.getCapacity(),
            event.getStatus(),
            registered,
            Math.max(0, event.getCapacity() - registered),
            counts.of(RegistrationStatus.WAITLISTED),
            EventTimes.isEnded(event, OffsetDateTime.now()),
            checkinOpen(event)
        );
    }

    private DashboardEventResponse toDashboard(Event event, Counts counts) {
        var now = OffsetDateTime.now();
        boolean started = !now.isBefore(event.getStartsAt());
        long confirmed = counts.holdingSpot();
        long checkedIn = counts.of(RegistrationStatus.CHECKED_IN);
        return new DashboardEventResponse(
            event.getId(),
            event.getName(),
            event.getVenue(),
            event.getStartsAt(),
            event.getEndsAt(),
            event.getStatus(),
            event.getCapacity(),
            confirmed,
            checkedIn,
            counts.of(RegistrationStatus.WAITLISTED),
            counts.of(RegistrationStatus.CANCELLED),
            started ? confirmed - checkedIn : null,
            started,
            EventTimes.isEnded(event, now),
            checkinOpen(event)
        );
    }
}
