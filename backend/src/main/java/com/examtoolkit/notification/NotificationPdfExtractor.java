package com.examtoolkit.notification;

import com.examtoolkit.common.ApiException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.text.BreakIterator;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;

@Service
public class NotificationPdfExtractor {
    private static final int MAX_PAGES = 120;
    private static final int MAX_CHARS = 300_000;
    private static final int MAX_EVIDENCE = 600;
    private static final int MAX_DOCUMENT_SPECS = 30;

    public record Evidence(String value, String evidence, int page) {}
    public record DocumentSpec(String documentType, String documentTypeCode, String evidence, int page,
                               Map<String, Evidence> fields) {}
    public record Preview(Map<String, Evidence> fields, List<DocumentSpec> documentSpecs, List<String> warnings) {}

    private record SourceLine(int page, String text) {}
    private record Label(String name, Pattern expression, Function<String, String> normalize) {}
    private record DocType(String label, String code, Pattern pattern) {}

    private static final List<Label> LABELS = List.of(
            label("examName", "(?:name of (?:the )?(?:examination|exam)|(?:examination|exam) name)", v -> literal(v, 200)),
            label("authorityName", "(?:conducting authority|examination authority|recruiting authority|issued by|name of (?:the )?authority)", v -> literal(v, 150)),
            label("title", "(?:notification title|notice title|title of (?:the )?(?:notification|notice))", v -> literal(v, 200)),
            label("identifier", "(?:examination notice|exam notice|notification|notice|centralised employment notice|cen)\\s*(?:no\\.?|number|#)", NotificationPdfExtractor::identifier),
            label("publicationDate", "(?:date of (?:publication|notification|issue|release|advertisement)|notification date|publication date|issue date|date published|published on)", NotificationPdfExtractor::date),
            label("applicationStartDate", "(?:application (?:opening date|start date|start)|date (?:&|and) time of opening(?: of (?:online )?applications?)?|(?:date of )?(?:opening|commencement) of (?:online )?applications?|opening date for (?:online )?applications?|start date for (?:online )?applications?)", NotificationPdfExtractor::date),
            label("applicationEndDate", "(?:application (?:closing date|end date|deadline)|date (?:&|and) time of closing(?: of (?:online )?applications?)?|last date for (?:receipt|submission) of (?:online )?applications?|last date (?:for (?:online )?applications?|to apply)|closing date for (?:online )?applications?|closing date of (?:online )?applications?)", NotificationPdfExtractor::date),
            label("examDate", "(?:date of (?:the )?(?:examination|exam)|examination date|exam date)", NotificationPdfExtractor::date)
    );
    private static final List<DocType> DOCUMENT_TYPES = List.of(
            new DocType("Photograph", "PHOTOGRAPH", ci("\\b(?:photograph|photo)\\b")),
            new DocType("Signature", "SIGNATURE", ci("\\bsignature\\b")),
            new DocType("Thumb impression", "THUMB_IMPRESSION", ci("\\bthumb impression\\b")),
            new DocType("Handwritten declaration", "HANDWRITTEN_DECLARATION", ci("\\bhand[- ]?written declaration\\b")),
            new DocType("Identity proof", "ID_PROOF", ci("\\b(?:identity proof|id proof)\\b"))
    );
    private static final List<DateTimeFormatter> DATE_FORMATS = List.of(
            format("uuuu-MM-dd"), format("d/M/uuuu"), format("d-M-uuuu"), format("d.M.uuuu"),
            format("d MMM uuuu"), format("d MMMM uuuu"), format("d-MMM-uuuu"), format("d-MMMM-uuuu")
    );
    private static final Pattern CLOCK = ci("^(.+?)\\s*(?:(?:at|till|until)\\s+|\\(\\s*)?\\d{1,2}[:.]\\d{2}\\s*(?:hours?|hrs?\\.?|IST|[ap]\\.?m\\.?)?\\s*\\)?$");
    private static final Pattern AUTHORITY_HEADING = ci("^(?:[A-Za-z ]+ Public Service Commission|Staff Selection Commission|Institute of Banking Personnel Selection|Railway Recruitment Board(?:, [A-Za-z ]+)?)$");
    private static final Pattern DIMENSIONS = ci("\\b([1-9]\\d{0,5})\\s*(?:px|pixels?)?\\s*[x×]\\s*([1-9]\\d{0,5})\\s*(?:px|pixels?)\\s*\\(\\s*(?:width|w)\\s*[x×]\\s*(?:height|h)\\s*\\)");
    private static final Pattern EXPLICIT_WIDTH = ci("\\b(?:image )?width\\s*[:=]\\s*([1-9]\\d{0,5})\\s*(?:px|pixels?)\\b");
    private static final Pattern EXPLICIT_HEIGHT = ci("\\b(?:image )?height\\s*[:=]\\s*([1-9]\\d{0,5})\\s*(?:px|pixels?)\\b");
    private static final Pattern BYTE_RANGE = ci("\\b(?:file )?size\\s*(?:range\\s*)?(?:[:=]|must be|should be)\\s*(?:between\\s+)?([1-9]\\d{0,9})\\s*(?:bytes?)?\\s*(?:to|and|[-–])\\s*([1-9]\\d{0,9})\\s*bytes?\\b");
    private static final Pattern MIN_BYTES = ci("\\b(?:minimum|min\\.?)\\s+(?:file )?size\\s*[:=]\\s*([1-9]\\d{0,9})\\s*bytes?\\b");
    private static final Pattern MAX_BYTES = ci("\\b(?:maximum|max\\.?)\\s+(?:file )?size\\s*[:=]\\s*([1-9]\\d{0,9})\\s*bytes?\\b");
    private static final Pattern FORMAT = ci("\\b(?:file|image|accepted) formats?\\s*(?:[:=]|must be|should be)\\s*((?:JPEG|JPG|PNG|PDF)(?:\\s*(?:,|/|or)\\s*(?:JPEG|JPG|PNG|PDF))*)(?=\\s*(?:[.;)]|$))");
    private static final Pattern MANDATORY = ci("\\b(?:is mandatory|is required|must be uploaded)\\b");
    private static final Pattern OPTIONAL = ci("\\b(?:is optional|is not mandatory|is not required)\\b");
    private static final Pattern RATIO = ci("\\baspect ratio\\s*[:=]\\s*([1-9]\\d{0,5}\\s*:\\s*[1-9]\\d{0,5})\\b");
    private static final Pattern BACKGROUND = ci("\\bbackground(?: colou?r)?\\s*[:=]\\s*(white|light blue|blue|off-white|plain white)(?=\\s*(?:[.;)]|$))");
    private static final Pattern SPEC_WORDING = ci("\\b(?:upload(?:ed|ing)?|dimensions?|size|format|pixels?|background|resolution|mandatory|required|optional|DPI|aspect ratio)\\b");
    private static final Pattern NEGATED_OR_CONDITIONAL = ci("\\b(?:samples?|examples?|if|unless|except|only if|illustration|rejected|incorrect|not acceptable|not valid)\\b");
    private static final Pattern RANGE_OR_ALTERNATIVE = ci("\\b(?:maximum|minimum|or|between|at least|at most|not exceed|no more|no less)\\b");

    public Preview preview(byte[] bytes) throws IOException {
        if (!new String(bytes, 0, Math.min(bytes.length, 5), StandardCharsets.US_ASCII).startsWith("%PDF-")) {
            throw ApiException.badRequest("The uploaded file must be a PDF.");
        }
        List<SourceLine> lines = new ArrayList<>();
        List<SourceLine> paragraphs = new ArrayList<>();
        int remaining = MAX_CHARS;
        try (var pdf = Loader.loadPDF(bytes)) {
            if (pdf.isEncrypted() || !pdf.getCurrentAccessPermission().canExtractContent()) {
                throw ApiException.badRequest("Choose an unencrypted notification PDF that allows text extraction.");
            }
            if (pdf.getNumberOfPages() > MAX_PAGES) {
                throw ApiException.badRequest("Notification PDFs may contain at most 120 pages.");
            }
            var stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            stripper.setParagraphEnd("\n\n");
            for (int page = 1; page <= pdf.getNumberOfPages(); page++) {
                stripper.setStartPage(page);
                stripper.setEndPage(page);
                var writer = new BoundedWriter(remaining);
                stripper.writeText(pdf, writer);
                remaining -= writer.text.length();
                String pageText = writer.text.toString();
                for (String paragraph : pageText.split("\\R[ \\t]*\\R|\\R(?=[ \\t]*(?:Photograph|Photo|Signature|Thumb impression|Handwritten declaration|Identity proof)\\b)")) {
                    if (!paragraph.isBlank()) paragraphs.add(new SourceLine(page, paragraph));
                }
                for (String rawLine : pageText.split("\\R")) {
                    if (!rawLine.isBlank() && rawLine.length() <= MAX_EVIDENCE) lines.add(new SourceLine(page, rawLine));
                }
            }
        }
        List<String> warnings = new ArrayList<>();
        if (lines.isEmpty()) warnings.add("No usable text was found. Scanned PDFs need a text layer; no OCR or guessing was attempted.");
        warnings.add("Review all values against the official notice. The preview does not verify the PDF's origin or create or publish anything.");
        List<DocumentSpec> documentSpecs = specs(paragraphs);
        if (documentSpecs.size() == MAX_DOCUMENT_SPECS) warnings.add("The preview is limited to the first 30 document evidence clauses; check the remaining PDF manually.");
        return new Preview(fields(lines), documentSpecs, List.copyOf(warnings));
    }

    private static Map<String, Evidence> fields(List<SourceLine> lines) {
        Map<String, Evidence> result = new LinkedHashMap<>();
        for (Label label : LABELS) {
            Evidence candidate = null;
            for (SourceLine line : lines) {
                String normalizedLine = cleanForMatch(line.text);
                var m = label.expression.matcher(normalizedLine);
                String value = null;
                if (m.matches()) {
                    value = label.normalize.apply(m.group(1).trim());
                } else if (line.page == 1 && "authorityName".equals(label.name)
                        && AUTHORITY_HEADING.matcher(normalizedLine).matches()) {
                    value = literal(normalizedLine, 150);
                }
                if (value == null) continue;
                if (candidate != null && !candidate.value.equalsIgnoreCase(value)) {
                    candidate = null;
                    break;
                }
                candidate = evidence(value, line);
            }
            result.put(label.name, candidate);
        }
        return Collections.unmodifiableMap(result);
    }

    private static List<DocumentSpec> specs(List<SourceLine> lines) {
        List<DocumentSpec> found = new ArrayList<>();
        for (SourceLine line : lines) {
            var iterator = BreakIterator.getSentenceInstance(Locale.ENGLISH);
            iterator.setText(line.text);
            for (int i = iterator.first(), j = iterator.next(); j != BreakIterator.DONE; i = j, j = iterator.next()) {
                String literal = line.text.substring(i, j).strip();
                if (literal.length() > MAX_EVIDENCE) continue;
                String sentence = cleanForMatch(literal);
                List<DocType> mentioned = DOCUMENT_TYPES.stream().filter(t -> t.pattern.matcher(sentence).find()).toList();
                if (mentioned.isEmpty() || !SPEC_WORDING.matcher(sentence).find()
                        || NEGATED_OR_CONDITIONAL.matcher(sentence).find()) continue;
                // Multiple subjects are shown as evidence only: the clause may not apply to every document.
                for (DocType type : mentioned) {
                    var source = new SourceLine(line.page, literal);
                    var spec = new DocumentSpec(type.label, type.code, literal, line.page,
                            specFields(source, sentence, mentioned.size() == 1));
                    if (!found.contains(spec)) found.add(spec);
                    if (found.size() == MAX_DOCUMENT_SPECS) return List.copyOf(found);
                }
            }
        }
        return List.copyOf(found);
    }

    private static Map<String, Evidence> specFields(SourceLine source, String text, boolean singleSubject) {
        Map<String, Evidence> fields = new LinkedHashMap<>();
        var sizeRange = BYTE_RANGE.matcher(text);
        var dimensions = DIMENSIONS.matcher(text);
        boolean hasSizeRange = singleSubject && sizeRange.find();
        boolean hasDimensions = singleSubject && !RANGE_OR_ALTERNATIVE.matcher(text).find() && dimensions.find();
        String min = hasSizeRange ? sizeRange.group(1) : singleSubject ? onlyMatch(MIN_BYTES, text) : null;
        String max = hasSizeRange ? sizeRange.group(2) : singleSubject ? onlyMatch(MAX_BYTES, text) : null;
        if (min != null && max != null && Long.parseLong(min) > Long.parseLong(max)) {
            min = null;
            max = null;
        }
        boolean mandatory = singleSubject && MANDATORY.matcher(text).find();
        boolean optional = singleSubject && OPTIONAL.matcher(text).find();
        String formats = singleSubject ? onlyMatch(FORMAT, text) : null;
        String accepted = formats == null ? null : "[" + String.join(",", ci("\\s*(?:,|/|or)\\s*").splitAsStream(formats)
                .map(v -> "\"" + v.toUpperCase(Locale.ENGLISH) + "\"").distinct().toList()) + "]";
        fields.put("mandatory", evidence(mandatory == optional ? null : Boolean.toString(mandatory), source));
        fields.put("acceptedInputFormats", evidence(accepted, source));
        fields.put("minSizeBytes", evidence(min, source));
        fields.put("maxSizeBytes", evidence(max, source));
        fields.put("widthPx", evidence(hasDimensions ? dimensions.group(1) : singleSubject ? onlyMatch(EXPLICIT_WIDTH, text) : null, source));
        fields.put("heightPx", evidence(hasDimensions ? dimensions.group(2) : singleSubject ? onlyMatch(EXPLICIT_HEIGHT, text) : null, source));
        fields.put("aspectRatio", evidence(singleSubject ? onlyMatch(RATIO, text) : null, source));
        fields.put("backgroundRule", evidence(singleSubject ? onlyMatch(BACKGROUND, text) : null, source));
        return Collections.unmodifiableMap(fields);
    }

    private static Evidence evidence(String value, SourceLine line) {
        return value == null ? null : new Evidence(value, line.text, line.page);
    }

    private static String onlyMatch(Pattern pattern, String text) {
        var match = pattern.matcher(text);
        if (!match.find()) return null;
        String first = match.group(1);
        while (match.find()) if (!first.equalsIgnoreCase(match.group(1))) return null;
        return first;
    }

    private static Label label(String key, String pattern, Function<String, String> normalize) {
        return new Label(key, ci("^\\s*" + pattern + "\\s*[:=]\\s*(.+)$"), normalize);
    }

    private static String literal(String value, int length) {
        return value.length() <= length && value.matches("(?=.*[A-Za-z])[A-Za-z0-9 ()\\[\\].,&/'–—-]+") ? value : null;
    }

    private static String identifier(String value) {
        value = value.replaceFirst("\\.$", "");
        return value.matches("[A-Za-z0-9][A-Za-z0-9 /._-]{0,89}") && value.matches(".*\\d.*") ? value : null;
    }

    private static String date(String value) {
        value = value.strip().replaceFirst("\\.$", "");
        String exact = parseDate(value);
        if (exact != null) return exact;
        var timed = CLOCK.matcher(value);
        return timed.matches() ? parseDate(timed.group(1).strip()) : null;
    }

    private static String parseDate(String value) {
        // If both orders are valid and different, a bare numeric date is ambiguous.
        if (value.matches("\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{4}")) {
            String[] parts = value.split("[/.-]");
            int first = Integer.parseInt(parts[0]);
            int second = Integer.parseInt(parts[1]);
            if (first <= 12 && second <= 12 && first != second) return null;
        }
        for (DateTimeFormatter fmt : DATE_FORMATS) {
            try {
                return LocalDate.parse(value, fmt).toString();
            } catch (DateTimeParseException ignored) {
                // Unrecognized or ambiguous input is left empty.
            }
        }
        return null;
    }

    private static DateTimeFormatter format(String pattern) {
        return new DateTimeFormatterBuilder().parseCaseInsensitive().appendPattern(pattern)
                .toFormatter(Locale.ENGLISH).withResolverStyle(ResolverStyle.STRICT);
    }

    private static String cleanForMatch(String text) {
        return text.replace('\u00a0', ' ').replaceAll("\\s+", " ").strip();
    }

    private static Pattern ci(String pattern) {
        return Pattern.compile(pattern, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    }

    private static final class BoundedWriter extends Writer {
        private final int limit;
        private final StringBuilder text = new StringBuilder();

        private BoundedWriter(int limit) { this.limit = limit; }

        @Override
        public void write(char[] buffer, int offset, int length) {
            if (length > limit - text.length()) {
                throw ApiException.badRequest("The PDF contains too much text to preview safely.");
            }
            text.append(buffer, offset, length);
        }

        @Override public void flush() {}
        @Override public void close() {}
    }
}
