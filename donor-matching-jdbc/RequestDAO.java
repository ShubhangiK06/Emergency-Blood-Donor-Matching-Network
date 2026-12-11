import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;

public class RequestDAO {

    private static final String SELECT_REQUESTS =
            "SELECT r.request_id, r.request_type, r.organ_needed, r.status, "
            + "rec.recipient_id, rec.name AS rec_name, rec.age, rec.blood_group, rec.urgency_level, "
            + "h.hospital_id, h.name AS hosp_name, h.city AS hosp_city "
            + "FROM DonationRequests r "
            + "JOIN Recipients rec ON r.recipient_id = rec.recipient_id "
            + "JOIN Hospitals h ON rec.hospital_id = h.hospital_id ";

    public Hospital findHospital(int id) throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement("SELECT hospital_id, name, city FROM Hospitals WHERE hospital_id = ?");
            ps.setInt(1, id);
            rs = ps.executeQuery();
            if (rs.next()) {
                return new Hospital(rs.getInt("hospital_id"), rs.getString("name"), rs.getString("city"));
            }
            return null;
        } finally {
            DBConnection.close(rs);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    public DonationRequest[] findPending() throws SQLException {
        Connection conn = null;
        Statement st = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            st = conn.createStatement();
            rs = st.executeQuery(SELECT_REQUESTS
                    + "WHERE r.status = 'PENDING' ORDER BY rec.urgency_level DESC, r.requested_at");
            return readRows(rs);
        } finally {
            DBConnection.close(rs);
            DBConnection.close(st);
            DBConnection.close(conn);
        }
    }

    public DonationRequest findById(int requestId) throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement(SELECT_REQUESTS + "WHERE r.request_id = ?");
            ps.setInt(1, requestId);
            rs = ps.executeQuery();
            DonationRequest[] rows = readRows(rs);
            if (rows.length == 0) {
                return null;
            }
            return rows[0];
        } finally {
            DBConnection.close(rs);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    public DonationRequest raise(String name, int age, String bloodGroup, int urgency,
                                 Hospital hospital, String type, String organ)
            throws SQLException, InvalidBloodGroupException {
        new Recipient(0, name, age, hospital.getCity(), bloodGroup, urgency, hospital);

        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet keys = null;
        try {
            conn = DBConnection.getConnection();
            conn.setAutoCommit(false);

            ps = conn.prepareStatement("INSERT INTO Recipients (name, age, blood_group, hospital_id, "
                    + "urgency_level) VALUES (?, ?, ?, ?, ?)", Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, name);
            ps.setInt(2, age);
            ps.setString(3, bloodGroup);
            ps.setInt(4, hospital.getId());
            ps.setInt(5, urgency);
            ps.executeUpdate();
            keys = ps.getGeneratedKeys();
            keys.next();
            int recipientId = keys.getInt(1);
            DBConnection.close(keys);
            DBConnection.close(ps);

            ps = conn.prepareStatement("INSERT INTO DonationRequests (recipient_id, request_type, "
                    + "organ_needed) VALUES (?, ?, ?)", Statement.RETURN_GENERATED_KEYS);
            ps.setInt(1, recipientId);
            ps.setString(2, type);
            if (organ == null) {
                ps.setNull(3, Types.VARCHAR);
            } else {
                ps.setString(3, organ);
            }
            ps.executeUpdate();
            keys = ps.getGeneratedKeys();
            keys.next();
            int requestId = keys.getInt(1);

            conn.commit();

            Recipient recipient = new Recipient(recipientId, name, age, hospital.getCity(),
                    bloodGroup, urgency, hospital);
            if (type.equals("ORGAN")) {
                return new OrganRequest(requestId, recipient, organ);
            }
            return new BloodRequest(requestId, recipient);
        } catch (SQLException e) {
            DBConnection.rollback(conn);
            throw e;
        } finally {
            DBConnection.close(keys);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    public Hospital[] findAllHospitals() throws SQLException {
        Connection conn = null;
        Statement st = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            st = conn.createStatement();
            rs = st.executeQuery("SELECT hospital_id, name, city FROM Hospitals ORDER BY hospital_id");
            Hospital[] result = new Hospital[16];
            int count = 0;
            while (rs.next()) {
                if (count == result.length) {
                    Hospital[] bigger = new Hospital[count * 2];
                    for (int i = 0; i < count; i++) {
                        bigger[i] = result[i];
                    }
                    result = bigger;
                }
                result[count] = new Hospital(rs.getInt("hospital_id"), rs.getString("name"), rs.getString("city"));
                count++;
            }
            Hospital[] exact = new Hospital[count];
            for (int i = 0; i < count; i++) {
                exact[i] = result[i];
            }
            return exact;
        } finally {
            DBConnection.close(rs);
            DBConnection.close(st);
            DBConnection.close(conn);
        }
    }

    private DonationRequest[] readRows(ResultSet rs) throws SQLException {
        DonationRequest[] result = new DonationRequest[16];
        int count = 0;
        while (rs.next()) {
            if (count == result.length) {
                DonationRequest[] bigger = new DonationRequest[count * 2];
                for (int i = 0; i < count; i++) {
                    bigger[i] = result[i];
                }
                result = bigger;
            }
            result[count] = fromRow(rs);
            count++;
        }
        DonationRequest[] exact = new DonationRequest[count];
        for (int i = 0; i < count; i++) {
            exact[i] = result[i];
        }
        return exact;
    }

    private DonationRequest fromRow(ResultSet rs) throws SQLException {
        try {
            Hospital hospital = new Hospital(rs.getInt("hospital_id"),
                    rs.getString("hosp_name"), rs.getString("hosp_city"));
            Recipient recipient = new Recipient(rs.getInt("recipient_id"), rs.getString("rec_name"),
                    rs.getInt("age"), rs.getString("hosp_city"), rs.getString("blood_group"),
                    rs.getInt("urgency_level"), hospital);
            int id = rs.getInt("request_id");
            String status = rs.getString("status");
            if (rs.getString("request_type").equals("ORGAN")) {
                return new OrganRequest(id, recipient, rs.getString("organ_needed"), status);
            }
            return new BloodRequest(id, recipient, status);
        } catch (InvalidBloodGroupException e) {
            throw new SQLException("Bad blood group stored in the database: " + e.getMessage());
        }
    }
}
