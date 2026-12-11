import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;

public class MatchDAO {

    private DonorDAO donorDao = new DonorDAO();

    public void saveMatch(DonationRequest request, Donor donor)
            throws DonorUnavailableException, IncompatibleMatchException, SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        try {
            conn = DBConnection.getConnection();
            conn.setAutoCommit(false);
            ps = conn.prepareStatement("INSERT INTO Matches (request_id, donor_id) VALUES (?, ?)");
            ps.setInt(1, request.getRequestId());
            ps.setInt(2, donor.getId());
            ps.executeUpdate();
            conn.commit();
        } catch (SQLException e) {
            DBConnection.rollback(conn);
            String message = e.getMessage();
            if (message != null && message.contains("cannot be null")) {
                throw new DonorUnavailableException(donor.getName() + " is no longer available "
                        + "(the database refused the reservation)");
            }
            if ("45000".equals(e.getSQLState()) && message != null) {
                if (message.contains("Donor is not available")) {
                    throw new DonorUnavailableException(donor.getName() + " is no longer available "
                            + "(the database refused the reservation)");
                }
                if (message.contains("Request is not pending")) {
                    throw new InvalidRequestException("Request " + request.getRequestId()
                            + " is not pending");
                }
                if (message.contains("does not match")) {
                    throw new IncompatibleMatchException("Donor type does not match request type");
                }
            }
            throw e;
        } finally {
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    public Donor matchWithProcedure(DonationRequest request)
            throws NoCompatibleDonorException, SQLException {
        Connection conn = null;
        CallableStatement cs = null;
        try {
            conn = DBConnection.getConnection();
            cs = conn.prepareCall("{call sp_match_request(?, ?, ?)}");
            cs.setInt(1, request.getRequestId());
            cs.registerOutParameter(2, Types.INTEGER);
            cs.registerOutParameter(3, Types.VARCHAR);
            cs.execute();

            int donorId = cs.getInt(2);
            String message = cs.getString(3);

            if ("Matched".equals(message)) {
                return donorDao.findById(donorId);
            }
            if ("No compatible donor available".equals(message)) {
                throw new NoCompatibleDonorException(message + " for request #" + request.getRequestId());
            }
            if ("Request is not pending".equals(message) || "Request not found".equals(message)) {
                throw new InvalidRequestException(message);
            }
            throw new SQLException("Stored procedure reported: " + message);
        } finally {
            DBConnection.close(cs);
            DBConnection.close(conn);
        }
    }

    public String[] latestMatches(int limit) throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement("SELECT match_id, donor, donor_group, recipient, recipient_group, "
                    + "hospital, status FROM v_match_report ORDER BY match_id DESC LIMIT ?");
            ps.setInt(1, limit);
            rs = ps.executeQuery();
            String[] lines = new String[limit];
            int count = 0;
            while (rs.next() && count < limit) {
                lines[count] = "#" + rs.getInt("match_id") + "  " + rs.getString("donor")
                        + " [" + rs.getString("donor_group") + "] -> " + rs.getString("recipient")
                        + " [" + rs.getString("recipient_group") + "] at " + rs.getString("hospital")
                        + " (" + rs.getString("status") + ")";
                count++;
            }
            String[] exact = new String[count];
            for (int i = 0; i < count; i++) {
                exact[i] = lines[i];
            }
            return exact;
        } finally {
            DBConnection.close(rs);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    public int countDuplicateDonors() throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement("SELECT COUNT(*) FROM (SELECT donor_id FROM Matches "
                    + "GROUP BY donor_id HAVING COUNT(*) > 1) x");
            rs = ps.executeQuery();
            rs.next();
            return rs.getInt(1);
        } finally {
            DBConnection.close(rs);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    public int countMatches() throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement("SELECT COUNT(*) FROM Matches");
            rs = ps.executeQuery();
            rs.next();
            return rs.getInt(1);
        } finally {
            DBConnection.close(rs);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    public String[][] latestMatchRows(int limit) throws SQLException {
        return readTextRows("SELECT match_id, donor, donor_group, recipient, recipient_group, hospital, "
                + "matched_at, status FROM v_match_report ORDER BY match_id DESC LIMIT ?", limit, 8);
    }

    public String[][] latestActivity(int limit) throws SQLException {
        return readTextRows("SELECT log_id, event_type, request_id, donor_id, message, logged_at "
                + "FROM ActivityLog ORDER BY log_id DESC LIMIT ?", limit, 6);
    }

    private String[][] readTextRows(String sql, int limit, int columns) throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement(sql);
            ps.setInt(1, limit);
            rs = ps.executeQuery();
            String[][] rows = new String[limit][columns];
            int count = 0;
            while (rs.next() && count < limit) {
                for (int c = 0; c < columns; c++) {
                    rows[count][c] = rs.getString(c + 1);
                }
                count++;
            }
            String[][] exact = new String[count][];
            for (int i = 0; i < count; i++) {
                exact[i] = rows[i];
            }
            return exact;
        } finally {
            DBConnection.close(rs);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }
}
