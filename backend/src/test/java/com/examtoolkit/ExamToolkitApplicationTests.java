package com.examtoolkit;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class ExamToolkitApplicationTests {

    @Test
    void contextLoads() {
        // Verifies the full context, Flyway migrations and security wiring start on H2.
    }
}
