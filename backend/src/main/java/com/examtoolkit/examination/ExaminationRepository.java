package com.examtoolkit.examination;

import com.examtoolkit.notification.NotificationRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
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

    String PUBLIC_EXAMINATION = """
            exists (select n.id from Notification n where n.recruitment.examination = e and
            """ + NotificationRepository.PUBLIC_PREDICATE + ")";

    @Query("""
            select e from Examination e join fetch e.authority
            where (:authorityId is null or e.authority.id = :authorityId)
              and (:category is null or lower(e.category) = lower(:category))
              and (:query is null or locate(lower(:query), lower(e.name)) > 0
                or locate(lower(:query), lower(e.code)) > 0)
              and
            """ + PUBLIC_EXAMINATION)
    List<Examination> findPublic(@Param("query") String query, @Param("category") String category,
                                 @Param("authorityId") Long authorityId, @Param("today") LocalDate today);

    @Query("select e from Examination e join fetch e.authority where e.id = :id and " + PUBLIC_EXAMINATION)
    Optional<Examination> findPublicById(@Param("id") Long id, @Param("today") LocalDate today);
}
