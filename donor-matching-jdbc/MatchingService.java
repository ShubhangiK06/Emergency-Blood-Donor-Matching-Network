import java.sql.SQLException;
import java.util.Date;

public class MatchingService {

    private final DonorDAO donorDao = new DonorDAO();
    private final RequestDAO requestDao = new RequestDAO();
    private final MatchDAO matchDao = new MatchDAO();
    private final MatchLogger logger;
    private final Stats stats = new Stats();

    private Donor[] donors = new Donor[0];
    private int donorCount = 0;

    public MatchingService(MatchLogger logger) {
        this.logger = logger;
    }

    public static class Stats {
        private int matched = 0;
        private int failed = 0;

        public synchronized void recordMatch() {
            matched++;
        }

        public synchronized void recordFailure() {
            failed++;
        }

        public synchronized String toString() {
            return "Matched: " + matched + ", Failed searches: " + failed;
        }
    }

    private class ReportPrinter {

        void printAvailability() {
            System.out.println("Available donors per blood group:");
            for (int g = 0; g < BloodGroup.GROUPS.length; g++) {
                int count = 0;
                for (int i = 0; i < donorCount; i++) {
                    if (donors[i].isAvailable()
                            && donors[i].getBloodGroup().equals(BloodGroup.GROUPS[g])) {
                        count++;
                    }
                }
                System.out.println("   " + BloodGroup.GROUPS[g] + " : " + count);
            }
            if (donorCount > 0) {
                int totalAge = 0;
                for (int i = 0; i < donorCount; i++) {
                    totalAge = totalAge + donors[i].getAge();
                }
                double average = (double) totalAge / donorCount;
                System.out.println("Average donor age: " + Math.round(average * 10) / 10.0);
            }
        }
    }

    public Stats getStats() {
        return stats;
    }

    public int countDuplicateDonors() throws SQLException {
        return matchDao.countDuplicateDonors();
    }

    public synchronized void refresh() throws SQLException {
        donors = donorDao.findAll();
        donorCount = donors.length;
    }

    public synchronized Donor registerDonor(Donor donor) throws SQLException {
        Donor saved = donorDao.insert(donor);
        logger.log("REGISTERED " + saved.describe());
        notifyAll();
        return saved;
    }

    public synchronized void printDonors(int limit) throws SQLException {
        refresh();
        int shown = donorCount;
        if (limit > 0 && limit < donorCount) {
            shown = limit;
        }
        for (int i = 0; i < shown; i++) {
            System.out.println("   " + donors[i].describe());
        }
        if (shown < donorCount) {
            System.out.println("   ... and " + (donorCount - shown) + " more");
        }
    }

    public synchronized void printReport() throws SQLException {
        refresh();
        ReportPrinter printer = new ReportPrinter();
        printer.printAvailability();
    }

    public void printMatchReport(int limit) throws SQLException {
        String[] lines = matchDao.latestMatches(limit);
        if (lines.length == 0) {
            System.out.println("   (no matches yet)");
        }
        for (int i = 0; i < lines.length; i++) {
            System.out.println("   " + lines[i]);
        }
    }

    public Donor[] allDonors() throws SQLException {
        return donorDao.findAll();
    }

    public Hospital[] hospitals() throws SQLException {
        return requestDao.findAllHospitals();
    }

    public int countMatches() throws SQLException {
        return matchDao.countMatches();
    }

    public String[][] matchRows(int limit) throws SQLException {
        return matchDao.latestMatchRows(limit);
    }

    public String[][] activityRows(int limit) throws SQLException {
        return matchDao.latestActivity(limit);
    }

    public Donor[] compatibleDonors(DonationRequest request) throws SQLException {
        Donor[] list = donorDao.findAll();
        int count = 0;
        for (int i = 0; i < list.length; i++) {
            if (list[i].isAvailable() && request.checkCompatibility(list[i])) {
                count++;
            }
        }
        Donor[] result = new Donor[count];
        int n = 0;
        for (int i = 0; i < list.length; i++) {
            if (list[i].isAvailable() && request.checkCompatibility(list[i])) {
                result[n] = list[i];
                n++;
            }
        }
        return result;
    }

    public DonationRequest raiseRequest(String name, int age, String bloodGroup, int urgency,
                                        int hospitalId, String type, String organ)
            throws SQLException, InvalidBloodGroupException {
        Hospital hospital = requestDao.findHospital(hospitalId);
        if (hospital == null) {
            throw new InvalidRequestException("Hospital " + hospitalId + " does not exist");
        }
        DonationRequest request = requestDao.raise(name, age, bloodGroup, urgency, hospital, type, organ);
        logger.log("RAISED  " + request);
        if (request.getRecipient().isUrgent()) {
            hospital.sendAlert("URGENT request #" + request.getRequestId() + " for " + name);
        }
        return request;
    }

    public DonationRequest[] pendingRequests() throws SQLException {
        return requestDao.findPending();
    }

    public DonationRequest findRequest(int requestId) throws SQLException {
        return requestDao.findById(requestId);
    }

    private Donor bestFrom(Donor[] list, int i, DonationRequest request) {
        if (i == list.length) {
            return null;
        }
        Donor restBest = bestFrom(list, i + 1, request);
        Donor current = list[i];

        boolean currentUsable = current.isAvailable() && request.checkCompatibility(current);
        if (!currentUsable) {
            return restBest;
        }
        if (restBest == null) {
            return current;
        }
        String needed = request.getRecipient().getBloodGroup();
        boolean currentExact = current.getBloodGroup().equals(needed);
        boolean restExact = restBest.getBloodGroup().equals(needed);
        if (restExact && !currentExact) {
            return restBest;
        }
        return current;
    }

    public synchronized Match tryMatch(DonationRequest request)
            throws DonorUnavailableException, IncompatibleMatchException, SQLException {
        if (!request.getStatus().equals(DonationRequest.PENDING)) {
            throw new InvalidRequestException("Request " + request.getRequestId() + " is not pending");
        }
        Donor[] list = donorDao.findAll();
        Donor best = bestFrom(list, 0, request);
        if (best == null) {
            return null;
        }
        return reserve(request, best);
    }

    public synchronized Match matchRequest(DonationRequest request)
            throws NoCompatibleDonorException, DonorUnavailableException,
                   IncompatibleMatchException, SQLException {
        Match match = tryMatch(request);
        if (match == null) {
            stats.recordFailure();
            logger.log("FAILED  " + request + " - no compatible donor");
            throw new NoCompatibleDonorException(
                    "No compatible donor available for request #" + request.getRequestId());
        }
        return match;
    }

    public synchronized Match matchOrWait(DonationRequest request, long maxWaitMillis)
            throws NoCompatibleDonorException, DonorUnavailableException,
                   IncompatibleMatchException, SQLException, InterruptedException {
        long deadline = System.currentTimeMillis() + maxWaitMillis;
        while (true) {
            Match match = tryMatch(request);
            if (match != null) {
                return match;
            }
            long remaining = deadline - System.currentTimeMillis();
            if (remaining <= 0) {
                stats.recordFailure();
                logger.log("FAILED  " + request + " - waited, no donor appeared");
                throw new NoCompatibleDonorException("Nobody became available for request #"
                        + request.getRequestId() + " within " + maxWaitMillis + " ms");
            }
            wait(remaining);
        }
    }

    public Match matchRequestUnsafe(DonationRequest request, long processingDelayMillis)
            throws NoCompatibleDonorException, DonorUnavailableException,
                   IncompatibleMatchException, SQLException, InterruptedException {
        if (!request.getStatus().equals(DonationRequest.PENDING)) {
            throw new InvalidRequestException("Request " + request.getRequestId() + " is not pending");
        }
        Donor[] list = donorDao.findAll();
        Donor best = bestFrom(list, 0, request);
        if (best == null) {
            throw new NoCompatibleDonorException(
                    "No compatible donor available for request #" + request.getRequestId());
        }
        Thread.sleep(processingDelayMillis);
        return reserve(request, best);
    }

    public synchronized Match reserve(DonationRequest request, Donor donor)
            throws DonorUnavailableException, IncompatibleMatchException, SQLException {
        if (!request.getStatus().equals(DonationRequest.PENDING)) {
            throw new InvalidRequestException("Request " + request.getRequestId() + " is not pending");
        }
        if (!request.checkCompatibility(donor)) {
            throw new IncompatibleMatchException(donor.getName() + " [" + donor.getBloodGroup()
                    + "] cannot give to request #" + request.getRequestId());
        }
        donor.reserve();

        boolean saved = false;
        try {
            matchDao.saveMatch(request, donor);
            saved = true;
        } finally {
            if (!saved) {
                donor.release();
            }
        }
        return finishMatch(request, donor);
    }

    public synchronized Match matchWithProcedure(DonationRequest request)
            throws NoCompatibleDonorException, SQLException {
        if (!request.getStatus().equals(DonationRequest.PENDING)) {
            throw new InvalidRequestException("Request " + request.getRequestId() + " is not pending");
        }
        Donor donor;
        try {
            donor = matchDao.matchWithProcedure(request);
        } catch (NoCompatibleDonorException e) {
            stats.recordFailure();
            logger.log("FAILED  " + request + " - no compatible donor (stored procedure)");
            throw e;
        }
        return finishMatch(request, donor);
    }

    private Match finishMatch(DonationRequest request, Donor donor) {
        request.markMatched();
        Match match = new Match(request, donor, new Date().toString());
        stats.recordMatch();
        logger.log("MATCHED " + match);
        request.getRecipient().getHospital().sendAlert(
                "Donor " + donor.getName() + " reserved for " + request.getRecipient().getName());
        return match;
    }
}
