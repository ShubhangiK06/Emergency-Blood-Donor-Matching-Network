import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;

public class ApiServer implements HttpHandler {

    private final MatchingService service;
    private final String webFolder;

    public ApiServer(MatchingService service, String webFolder) {
        this.service = service;
        this.webFolder = webFolder;
    }

    public static void main(String[] args) throws IOException {
        int port = 8080;
        String envPort = System.getenv("PORT");
        if (envPort != null && !envPort.trim().isEmpty()) {
            port = Integer.parseInt(envPort.trim());
        } else
        if (args.length > 0) {
            port = Integer.parseInt(args[0]);
        }
        MatchingService service = new MatchingService(new MatchLogger("match_log.txt"));
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/", new ApiServer(service, "web"));
        server.setExecutor(Executors.newFixedThreadPool(4));
        server.start();                     // handles one request at a time, which keeps things simple
        System.out.println("Server running at http://localhost:" + port + "   (press Ctrl+C to stop)");
    }

    public void handle(HttpExchange ex) throws IOException {
        try {
            ex.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
            ex.getResponseHeaders().add("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
            ex.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type");

            String method = ex.getRequestMethod();
            String path = ex.getRequestURI().getPath();
            if (method.equals("OPTIONS")) {
                ex.sendResponseHeaders(204, -1);         // answer to the browser's "may I?" check
                return;
            }
            if (path.startsWith("/api/")) {
                route(ex, method, path, readParams(ex));
            } else {
                serveFile(ex, path);
            }
        } catch (Exception e) {
            sendJson(ex, 500, Json.error("Server error: " + e.getMessage()));
        } finally {
            ex.close();
        }
    }


    private void route(HttpExchange ex, String method, String path, Map<String, String> p) throws IOException {
        try {
            if (method.equals("GET") && path.equals("/api/health")) {
                sendJson(ex, 200, "{\"ok\":true,\"status\":\"running\"}");
            } else if (method.equals("GET") && path.equals("/api/stats")) {
                sendJson(ex, 200, stats());
            } else if (method.equals("GET") && path.equals("/api/hospitals")) {
                sendJson(ex, 200, hospitals());
            } else if (method.equals("GET") && path.equals("/api/donors")) {
                sendJson(ex, 200, donors(p.get("availability")));
            } else if (method.equals("POST") && path.equals("/api/donors")) {
                sendJson(ex, 201, createDonor(p));
            } else if (method.equals("GET") && path.equals("/api/requests/pending")) {
                sendJson(ex, 200, pendingRequests());
            } else if (method.equals("POST") && path.equals("/api/requests")) {
                sendJson(ex, 201, createRequest(p));
            } else if (method.equals("GET") && path.equals("/api/compatible")) {
                sendJson(ex, 200, compatible(p));
            } else if (method.equals("POST") && path.equals("/api/match")) {
                sendJson(ex, 200, match(p));
            } else if (method.equals("GET") && path.equals("/api/matches")) {
                sendJson(ex, 200, matches());
            } else if (method.equals("GET") && path.equals("/api/activity")) {
                sendJson(ex, 200, activity());
            } else if (method.equals("POST") && path.equals("/api/dispatch")) {
                sendJson(ex, 200, dispatch());
            } else if (method.equals("POST") && path.equals("/api/simulate")) {
                sendJson(ex, 200, simulate());
            } else {
                sendJson(ex, 404, Json.error("No such endpoint: " + method + " " + path));
            }
        } catch (NumberFormatException e) {
            sendJson(ex, 400, Json.error("A number was expected: " + e.getMessage()));
        } catch (InvalidBloodGroupException e) {
            sendJson(ex, 400, Json.error(e.getMessage()));
        } catch (InvalidRequestException e) {
            sendJson(ex, 400, Json.error(e.getMessage()));
        } catch (NoCompatibleDonorException e) {
            sendJson(ex, 409, Json.error(e.getMessage()));
        } catch (DonorUnavailableException e) {
            sendJson(ex, 409, Json.error(e.getMessage()));
        } catch (IncompatibleMatchException e) {
            sendJson(ex, 409, Json.error(e.getMessage()));
        } catch (SQLException e) {
            sendJson(ex, 500, Json.error("Database error: " + e.getMessage()));
        } catch (Exception e) {
            sendJson(ex, 500, Json.error("Server error: " + e.getMessage()));
        }
    }


    private String stats() throws SQLException {
        Donor[] all = service.allDonors();
        int available = 0;
        int[] perGroup = new int[BloodGroup.GROUPS.length];
        for (int i = 0; i < all.length; i++) {
            if (all[i].isAvailable()) {
                available++;
                for (int g = 0; g < BloodGroup.GROUPS.length; g++) {
                    if (BloodGroup.GROUPS[g].equals(all[i].getBloodGroup())) {
                        perGroup[g]++;
                    }
                }
            }
        }
        StringBuilder sb = new StringBuilder("{\"ok\":true");
        sb.append(",\"totalDonors\":").append(all.length);
        sb.append(",\"availableDonors\":").append(available);
        sb.append(",\"pendingRequests\":").append(service.pendingRequests().length);
        sb.append(",\"matches\":").append(service.countMatches());
        sb.append(",\"byGroup\":[");
        for (int g = 0; g < perGroup.length; g++) {
            if (g > 0) {
                sb.append(",");
            }
            sb.append("{\"group\":").append(Json.quote(BloodGroup.GROUPS[g]));
            sb.append(",\"available\":").append(perGroup[g]).append("}");
        }
        sb.append("]}");
        return sb.toString();
    }

    private String hospitals() throws SQLException {
        Hospital[] list = service.hospitals();
        StringBuilder sb = new StringBuilder("{\"ok\":true,\"hospitals\":[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) {
                sb.append(",");
            }
            sb.append(hospitalJson(list[i]));
        }
        sb.append("]}");
        return sb.toString();
    }

    private String donors(String availability) throws SQLException {
        Donor[] all = service.allDonors();
        StringBuilder sb = new StringBuilder("{\"ok\":true,\"donors\":[");
        int count = 0;
        for (int i = 0; i < all.length; i++) {
            if (availability == null || availability.equals("") || availability.equals(all[i].getAvailability())) {
                if (count > 0) {
                    sb.append(",");
                }
                sb.append(donorJson(all[i]));
                count++;
            }
        }
        sb.append("],\"count\":").append(count).append("}");
        return sb.toString();
    }

    private String pendingRequests() throws SQLException {
        DonationRequest[] list = service.pendingRequests();
        StringBuilder sb = new StringBuilder("{\"ok\":true,\"requests\":[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) {
                sb.append(",");
            }
            sb.append(requestJson(list[i]));
        }
        sb.append("],\"count\":").append(list.length).append("}");
        return sb.toString();
    }

    private String compatible(Map<String, String> p) throws SQLException {
        int id = Integer.parseInt(need(p, "requestId"));
        DonationRequest request = service.findRequest(id);
        if (request == null) {
            throw new InvalidRequestException("No request with id " + id);
        }
        Donor[] list = service.compatibleDonors(request);
        StringBuilder sb = new StringBuilder("{\"ok\":true,\"requestId\":" + id + ",\"donors\":[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) {
                sb.append(",");
            }
            sb.append(donorJson(list[i]));
        }
        sb.append("],\"count\":").append(list.length).append("}");
        return sb.toString();
    }

    private String matches() throws SQLException {
        String[][] rows = service.matchRows(20);
        StringBuilder sb = new StringBuilder("{\"ok\":true,\"matches\":[");
        for (int i = 0; i < rows.length; i++) {
            if (i > 0) {
                sb.append(",");
            }
            sb.append("{\"matchId\":").append(rows[i][0]);
            sb.append(",\"donor\":").append(Json.quote(rows[i][1]));
            sb.append(",\"donorGroup\":").append(Json.quote(rows[i][2]));
            sb.append(",\"recipient\":").append(Json.quote(rows[i][3]));
            sb.append(",\"recipientGroup\":").append(Json.quote(rows[i][4]));
            sb.append(",\"hospital\":").append(Json.quote(rows[i][5]));
            sb.append(",\"matchedAt\":").append(Json.quote(rows[i][6]));
            sb.append(",\"status\":").append(Json.quote(rows[i][7])).append("}");
        }
        sb.append("]}");
        return sb.toString();
    }

    private String activity() throws SQLException {
        String[][] rows = service.activityRows(20);
        StringBuilder sb = new StringBuilder("{\"ok\":true,\"activity\":[");
        for (int i = 0; i < rows.length; i++) {
            if (i > 0) {
                sb.append(",");
            }
            sb.append("{\"logId\":").append(rows[i][0]);
            sb.append(",\"event\":").append(Json.quote(rows[i][1]));
            sb.append(",\"requestId\":").append(rows[i][2]);
            sb.append(",\"donorId\":").append(rows[i][3]);
            sb.append(",\"message\":").append(Json.quote(rows[i][4]));
            sb.append(",\"loggedAt\":").append(Json.quote(rows[i][5])).append("}");
        }
        sb.append("]}");
        return sb.toString();
    }


    private String createDonor(Map<String, String> p) throws SQLException, InvalidBloodGroupException {
        String name = need(p, "name");
        int age = Integer.parseInt(need(p, "age"));
        String city = need(p, "city");
        String group = need(p, "bloodGroup");
        String organ = p.get("organType");

        Donor donor;
        if (organ == null || organ.trim().equals("")) {
            donor = new Donor(0, name, age, city, group);
        } else {
            donor = new OrganDonor(0, name, age, city, group, organ.trim().toUpperCase());
        }
        Donor saved = service.registerDonor(donor);
        return "{\"ok\":true,\"donor\":" + donorJson(saved) + "}";
    }

    private String createRequest(Map<String, String> p) throws SQLException, InvalidBloodGroupException {
        String name = need(p, "name");
        int age = Integer.parseInt(need(p, "age"));
        String group = need(p, "bloodGroup");
        int urgency = Integer.parseInt(need(p, "urgency"));
        int hospitalId = Integer.parseInt(need(p, "hospitalId"));
        String type = need(p, "type").toUpperCase();

        DonationRequest request;
        if (type.equals("ORGAN")) {
            request = service.raiseRequest(name, age, group, urgency, hospitalId, "ORGAN",
                    need(p, "organ").toUpperCase());
        } else if (type.equals("BLOOD")) {
            request = service.raiseRequest(name, age, group, urgency, hospitalId, "BLOOD", null);
        } else {
            throw new InvalidRequestException("type must be BLOOD or ORGAN");
        }
        return "{\"ok\":true,\"request\":" + requestJson(request) + "}";
    }

    private String match(Map<String, String> p) throws SQLException, NoCompatibleDonorException,
            DonorUnavailableException, IncompatibleMatchException {
        int id = Integer.parseInt(need(p, "requestId"));
        String how = p.get("method");
        DonationRequest request = service.findRequest(id);
        if (request == null) {
            throw new InvalidRequestException("No request with id " + id);
        }
        Match match;
        if ("procedure".equals(how)) {
            match = service.matchWithProcedure(request);       // the database does the work
        } else {
            match = service.matchRequest(request);             // Java chooses, JDBC transaction saves
        }
        return "{\"ok\":true,\"method\":" + Json.quote("procedure".equals(how) ? "procedure" : "java")
                + ",\"match\":{\"requestId\":" + id
                + ",\"requestType\":" + Json.quote(request.getRequestType())
                + ",\"recipient\":" + Json.quote(request.getRecipient().getName())
                + ",\"hospital\":" + Json.quote(request.getRecipient().getHospital().getName())
                + ",\"donor\":" + donorJson(match.getDonor()) + "}}";
    }

    private String dispatch() throws SQLException {
        DonationRequest[] pending = service.pendingRequests();     // already ordered by urgency
        int matched = 0;
        int waiting = 0;
        StringBuilder results = new StringBuilder("[");
        for (int i = 0; i < pending.length; i++) {
            DonationRequest r = pending[i];
            Match match = null;
            String note = null;
            try {
                match = service.tryMatch(r);
            } catch (DonorUnavailableException e) {
                note = e.getMessage();
            } catch (IncompatibleMatchException e) {
                note = e.getMessage();
            } catch (InvalidRequestException e) {
                note = e.getMessage();
            }
            if (i > 0) {
                results.append(",");
            }
            results.append("{\"requestId\":").append(r.getRequestId());
            results.append(",\"recipient\":").append(Json.quote(r.getRecipient().getName()));
            results.append(",\"urgency\":").append(r.getRecipient().getUrgencyLevel());
            results.append(",\"bloodGroup\":").append(Json.quote(r.getRecipient().getBloodGroup()));
            if (match != null) {
                matched++;
                results.append(",\"status\":\"MATCHED\",\"donor\":").append(donorJson(match.getDonor()));
            } else {
                waiting++;
                results.append(",\"status\":\"WAITING\",\"donor\":null");
            }
            results.append(",\"note\":").append(Json.quote(note)).append("}");
        }
        results.append("]");
        return "{\"ok\":true,\"checked\":" + pending.length + ",\"matched\":" + matched
                + ",\"waiting\":" + waiting + ",\"results\":" + results + "}";
    }

    private String simulate() throws SQLException, InvalidBloodGroupException, InterruptedException {
        int[] urgency = {5, 2, 4, 1, 3};
        DonationRequest[] requests = new DonationRequest[5];
        for (int i = 0; i < 5; i++) {
            requests[i] = service.raiseRequest("Sim Recipient " + (i + 1), 30 + i, "A+",
                    urgency[i], i + 1, "BLOOD", null);
        }

        HospitalThread[] round1 = new HospitalThread[5];
        for (int i = 0; i < 5; i++) {
            round1[i] = new HospitalThread("Hospital-" + (i + 1), service, requests[i], false, 150);
        }
        for (int i = 0; i < 5; i++) {
            round1[i].start();
        }
        for (int i = 0; i < 5; i++) {
            round1[i].join();
        }

        int pending = 0;
        for (int i = 0; i < 5; i++) {
            if (requests[i].getStatus().equals(DonationRequest.PENDING)) {
                pending++;
            }
        }
        HospitalThread[] round2 = new HospitalThread[pending];
        int n = 0;
        for (int i = 0; i < 5; i++) {
            if (requests[i].getStatus().equals(DonationRequest.PENDING)) {
                round2[n] = new HospitalThread("Hospital-" + (i + 1), service, requests[i], true, 0);
                n++;
            }
        }
        for (int i = 0; i < round2.length; i++) {
            round2[i].start();
        }
        for (int i = 0; i < round2.length; i++) {
            round2[i].join();
        }

        return "{\"ok\":true,\"round1\":" + threadsJson(round1) + ",\"round2\":" + threadsJson(round2)
                + ",\"duplicateDonors\":" + service.countDuplicateDonors() + "}";
    }

    private String threadsJson(HospitalThread[] threads) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < threads.length; i++) {
            if (i > 0) {
                sb.append(",");
            }
            sb.append("{\"thread\":").append(Json.quote(threads[i].getName()));
            sb.append(",\"priority\":").append(threads[i].getPriority());
            sb.append(",\"requestId\":").append(threads[i].getRequest().getRequestId());
            sb.append(",\"collision\":").append(threads[i].isCollision());
            sb.append(",\"outcome\":").append(Json.quote(threads[i].getOutcome())).append("}");
        }
        sb.append("]");
        return sb.toString();
    }


    private String donorJson(Donor d) {
        return "{\"id\":" + d.getId() + ",\"name\":" + Json.quote(d.getName()) + ",\"age\":" + d.getAge()
                + ",\"bloodGroup\":" + Json.quote(d.getBloodGroup())
                + ",\"type\":" + Json.quote(d.getDonationType())
                + ",\"organ\":" + Json.quote(d.getOrganType())
                + ",\"city\":" + Json.quote(d.getCity())
                + ",\"availability\":" + Json.quote(d.getAvailability()) + "}";
    }

    private String hospitalJson(Hospital h) {
        return "{\"id\":" + h.getId() + ",\"name\":" + Json.quote(h.getName())
                + ",\"city\":" + Json.quote(h.getCity()) + "}";
    }

    private String requestJson(DonationRequest r) {
        Recipient rec = r.getRecipient();
        return "{\"id\":" + r.getRequestId() + ",\"type\":" + Json.quote(r.getRequestType())
                + ",\"organ\":" + Json.quote(r.getOrganNeeded())
                + ",\"status\":" + Json.quote(r.getStatus())
                + ",\"recipient\":{\"id\":" + rec.getId() + ",\"name\":" + Json.quote(rec.getName())
                + ",\"age\":" + rec.getAge() + ",\"bloodGroup\":" + Json.quote(rec.getBloodGroup())
                + ",\"urgency\":" + rec.getUrgencyLevel() + "}"
                + ",\"hospital\":" + hospitalJson(rec.getHospital()) + "}";
    }


    private String need(Map<String, String> p, String key) {
        String value = p.get(key);
        if (value == null || value.trim().equals("")) {
            throw new InvalidRequestException("Missing field: " + key);
        }
        return value.trim();
    }

    private Map<String, String> readParams(HttpExchange ex) throws IOException {
        Map<String, String> params = new HashMap<String, String>();
        addPairs(params, ex.getRequestURI().getRawQuery());
        if (ex.getRequestMethod().equals("POST")) {
            InputStream in = ex.getRequestBody();
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[1024];
            int count;
            while ((count = in.read(chunk)) != -1) {
                buffer.write(chunk, 0, count);
            }
            addPairs(params, new String(buffer.toByteArray(), "UTF-8"));
        }
        return params;
    }

    private void addPairs(Map<String, String> params, String text) throws IOException {
        if (text == null || text.equals("")) {
            return;
        }
        String[] pairs = text.split("&");
        for (int i = 0; i < pairs.length; i++) {
            int pos = pairs[i].indexOf("=");
            if (pos > 0) {
                String key = URLDecoder.decode(pairs[i].substring(0, pos), "UTF-8");
                String value = URLDecoder.decode(pairs[i].substring(pos + 1), "UTF-8");
                params.put(key, value);
            }
        }
    }


    private void sendJson(HttpExchange ex, int status, String body) throws IOException {
        send(ex, status, "application/json; charset=utf-8", body.getBytes("UTF-8"));
    }

    private void send(HttpExchange ex, int status, String type, byte[] bytes) throws IOException {
        ex.getResponseHeaders().set("Content-Type", type);
        ex.sendResponseHeaders(status, bytes.length);
        OutputStream out = ex.getResponseBody();
        out.write(bytes);
        out.close();
    }

    private void serveFile(HttpExchange ex, String path) throws IOException {
        if (path.equals("/")) {
            path = "/index.html";
        }
        File root = new File(webFolder).getCanonicalFile();
        File file = new File(root, path).getCanonicalFile();
        if (!file.getPath().startsWith(root.getPath()) || !file.isFile()) {
            send(ex, 404, "text/plain; charset=utf-8", "File not found".getBytes("UTF-8"));
            return;
        }
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        FileInputStream in = new FileInputStream(file);
        try {
            byte[] chunk = new byte[4096];
            int count;
            while ((count = in.read(chunk)) != -1) {
                buffer.write(chunk, 0, count);
            }
        } finally {
            in.close();
        }
        send(ex, 200, contentType(file.getName()), buffer.toByteArray());
    }

    private String contentType(String name) {
        String n = name.toLowerCase();
        if (n.endsWith(".html")) {
            return "text/html; charset=utf-8";
        } else if (n.endsWith(".css")) {
            return "text/css; charset=utf-8";
        } else if (n.endsWith(".js")) {
            return "application/javascript; charset=utf-8";
        } else if (n.endsWith(".json")) {
            return "application/json; charset=utf-8";
        } else if (n.endsWith(".svg")) {
            return "image/svg+xml";
        } else if (n.endsWith(".png")) {
            return "image/png";
        } else if (n.endsWith(".jpg") || n.endsWith(".jpeg")) {
            return "image/jpeg";
        } else if (n.endsWith(".ico")) {
            return "image/x-icon";
        }
        return "application/octet-stream";
    }
}
