import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;

public class DonorDAO {

    private static final String COLUMNS =
            "donor_id, name, age, blood_group, donor_type, organ_type, city, availability";

    public Donor[] findAll() throws SQLException {
        Connection conn = null;
        Statement st = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            st = conn.createStatement();
            rs = st.executeQuery("SELECT " + COLUMNS + " FROM Donors ORDER BY donor_id");
            return readRows(rs);
        } finally {
            DBConnection.close(rs);
            DBConnection.close(st);
            DBConnection.close(conn);
        }
    }

    public Donor findById(int id) throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement("SELECT " + COLUMNS + " FROM Donors WHERE donor_id = ?");
            ps.setInt(1, id);
            rs = ps.executeQuery();
            Donor[] rows = readRows(rs);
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

    public Donor insert(Donor d) throws SQLException {
        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet keys = null;
        try {
            conn = DBConnection.getConnection();
            ps = conn.prepareStatement(
                    "INSERT INTO Donors (name, age, blood_group, donor_type, organ_type, city, availability) "
                    + "VALUES (?, ?, ?, ?, ?, ?, ?)", Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, d.getName());
            ps.setInt(2, d.getAge());
            ps.setString(3, d.getBloodGroup());
            ps.setString(4, d.getDonationType());
            if (d.getOrganType() == null) {
                ps.setNull(5, Types.VARCHAR);
            } else {
                ps.setString(5, d.getOrganType());
            }
            ps.setString(6, d.getCity());
            ps.setString(7, d.getAvailability());
            ps.executeUpdate();

            keys = ps.getGeneratedKeys();
            keys.next();
            int newId = keys.getInt(1);
            return build(newId, d.getName(), d.getAge(), d.getCity(), d.getBloodGroup(),
                    d.getDonationType(), d.getOrganType(), d.getAvailability());
        } catch (InvalidBloodGroupException e) {
            throw new SQLException("Unexpected blood group problem: " + e.getMessage());
        } finally {
            DBConnection.close(keys);
            DBConnection.close(ps);
            DBConnection.close(conn);
        }
    }

    private Donor[] readRows(ResultSet rs) throws SQLException {
        Donor[] result = new Donor[16];
        int count = 0;
        while (rs.next()) {
            if (count == result.length) {
                Donor[] bigger = new Donor[count * 2];
                for (int i = 0; i < count; i++) {
                    bigger[i] = result[i];
                }
                result = bigger;
            }
            result[count] = fromRow(rs);
            count++;
        }
        Donor[] exact = new Donor[count];
        for (int i = 0; i < count; i++) {
            exact[i] = result[i];
        }
        return exact;
    }

    private Donor fromRow(ResultSet rs) throws SQLException {
        try {
            return build(rs.getInt("donor_id"), rs.getString("name"), rs.getInt("age"),
                    rs.getString("city"), rs.getString("blood_group"), rs.getString("donor_type"),
                    rs.getString("organ_type"), rs.getString("availability"));
        } catch (InvalidBloodGroupException e) {
            throw new SQLException("Bad blood group stored in the database: " + e.getMessage());
        }
    }

    private Donor build(int id, String name, int age, String city, String group,
                        String type, String organ, String availability)
            throws InvalidBloodGroupException {
        if (type.equals("ORGAN")) {
            return new OrganDonor(id, name, age, city, group, organ, availability);
        }
        return new Donor(id, name, age, city, group, availability);
    }
}
