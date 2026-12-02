package com.johannn07.checkin.service;

import java.util.Comparator;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.johannn07.checkin.dto.StaffUserRequest;
import com.johannn07.checkin.dto.StaffUserResponse;
import com.johannn07.checkin.entity.AuditAction;
import com.johannn07.checkin.entity.StaffUser;
import com.johannn07.checkin.repository.StaffUserRepository;

import jakarta.persistence.EntityManager;

/** Organizer-only: list staff accounts and create new ones (door staff or another organizer). */
@Service
public class StaffUserService {
    private final StaffUserRepository staffUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final EntityManager entityManager;

    public StaffUserService(StaffUserRepository staffUserRepository, PasswordEncoder passwordEncoder,
            AuditService auditService, EntityManager entityManager) {
        this.staffUserRepository = staffUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.entityManager = entityManager;
    }

    @Transactional(readOnly = true)
    public List<StaffUserResponse> list() {
        return staffUserRepository.findAll().stream()
            .sorted(Comparator.comparing(StaffUser::getId))
            .map(StaffUserService::toResponse)
            .toList();
    }

    @Transactional
    public StaffUserResponse create(StaffUserRequest request, String organizerUsername) {
        String username = request.username().trim();
        if (staffUserRepository.findByUsername(username).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username \"" + username + "\" is already taken");
        }
        StaffUser user = new StaffUser();
        user.setUsername(username);
        user.setName(request.name().trim());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        staffUserRepository.saveAndFlush(user);
        entityManager.refresh(user); // load created_at, which the database fills in

        auditService.record(AuditAction.STAFF_CREATED, staffUserRepository.findByUsername(organizerUsername).orElse(null),
            null, user.getId(), "Created " + (request.role().equals("ORGANIZER") ? "organizer" : "door staff")
                + " account \"" + username + "\" (" + user.getName() + ")");
        return toResponse(user);
    }

    private static StaffUserResponse toResponse(StaffUser user) {
        return new StaffUserResponse(user.getId(), user.getUsername(), user.getName(), user.getRole(), user.getCreatedAt());
    }
}
