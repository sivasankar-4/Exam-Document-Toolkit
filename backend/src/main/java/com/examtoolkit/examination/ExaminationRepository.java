package com.examtoolkit.examination;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExaminationRepository extends JpaRepository<Examination, Long> {
    List<Examination> findByAuthorityId(Long authorityId);
    List<Examination> findByCategoryIgnoreCase(String category);
    List<Examination> findByNameContainingIgnoreCaseOrCodeContainingIgnoreCase(String name, String code);
}
