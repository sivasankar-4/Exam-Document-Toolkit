package com.examtoolkit.examination;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExaminationRepository extends JpaRepository<Examination, Long> {
    @Override
    @EntityGraph(attributePaths = "authority")
    List<Examination> findAll();

    @Override
    @EntityGraph(attributePaths = "authority")
    Optional<Examination> findById(Long id);

    @EntityGraph(attributePaths = "authority")
    List<Examination> findByAuthorityId(Long authorityId);
    @EntityGraph(attributePaths = "authority")
    List<Examination> findByCategoryIgnoreCase(String category);
    @EntityGraph(attributePaths = "authority")
    List<Examination> findByNameContainingIgnoreCaseOrCodeContainingIgnoreCase(String name, String code);
}
