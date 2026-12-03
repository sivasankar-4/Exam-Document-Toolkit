package com.examtoolkit.notification;

import com.examtoolkit.common.ApiException;

import java.net.URI;
import java.time.LocalDate;
import java.util.Locale;

/** These prerequisites do not replace a human checking the cited notice. */
public final class PublicationRequirements {

    private PublicationRequirements() {}

    public static void requireOfficialDetails(Notification notification) {
        LocalDate date = notification.getPublicationDate();
        if (date == null) {
            throw ApiException.conflict("Set the official publication date before verifying or publishing");
        }
        String host = httpsHost(notification.getOfficialUrl());
        String authorityHost = httpsHost(notification.getRecruitment().getExamination()
                .getAuthority().getWebsiteUrl());
        if (host == null || !(host.endsWith(".gov.in") || host.endsWith(".nic.in")
                || matchesDomain(host, "ibps.in") || matchesDomain(host, authorityHost))) {
            throw ApiException.conflict("Link the official notice on a government or conducting authority site before verifying or publishing");
        }
    }

    private static boolean matchesDomain(String host, String domain) {
        if (domain == null) {
            return false;
        }
        String base = domain.startsWith("www.") ? domain.substring(4) : domain;
        return host.equals(base) || host.endsWith("." + base);
    }

    private static String httpsHost(String url) {
        if (url == null) {
            return null;
        }
        try {
            URI uri = URI.create(url);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || (uri.getPort() != -1 && uri.getPort() != 443)) {
                return null;
            }
            return uri.getHost().toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException invalidUrl) {
            return null;
        }
    }
}
