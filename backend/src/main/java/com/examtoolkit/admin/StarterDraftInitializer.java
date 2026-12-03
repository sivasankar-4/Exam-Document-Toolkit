package com.examtoolkit.admin;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("local")
@ConditionalOnProperty(name = "app.starter-drafts.enabled", havingValue = "true")
public class StarterDraftInitializer implements CommandLineRunner {

    private final JdbcTemplate jdbc;

    public StarterDraftInitializer(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(String... args) {
        jdbc.execute((ConnectionCallback<Void>) connection -> {
            // Never import into a remote database, even if the local profile is misconfigured.
            String url = connection.getMetaData().getURL();
            if (!url.matches("jdbc:mysql://(?:localhost|127\\.0\\.0\\.1)(?::[0-9]+)?/exam_toolkit(?:\\?.*)?")) {
                throw new IllegalStateException("Starter drafts require the local exam_toolkit MySQL database.");
            }
            ScriptUtils.executeSqlScript(connection, new ClassPathResource("starter-drafts.sql"));
            return null;
        });
    }
}

