import java.io.BufferedReader;
import java.io.FileReader;
import java.io.IOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayDeque;
import java.util.Deque;

public class DBConnection {

    private static final int MAX_POOL_SIZE = 3;
    private static final Deque<Connection> POOL = new ArrayDeque<Connection>();

    public static Connection getConnection() throws SQLException {
        while (true) {
            Connection pooled = null;
            synchronized (POOL) {
                if (!POOL.isEmpty()) {
                    pooled = POOL.pop();
                }
            }
            if (pooled == null) {
                break;
            }
            try {
                if (!pooled.isClosed() && pooled.isValid(2)) {
                    return pooled;
                }
            } catch (SQLException ignore) {
            }
            closeQuietly(pooled);
        }
        return openNewConnection();
    }

    private static Connection openNewConnection() throws SQLException {
        String envUrl = System.getenv("DB_URL");
        String envUser = System.getenv("DB_USER");
        String envPassword = System.getenv("DB_PASSWORD");
        if (envUrl != null && !envUrl.trim().isEmpty()
                && envUser != null && !envUser.trim().isEmpty()
                && envPassword != null) {
            return DriverManager.getConnection(envUrl.trim(), envUser.trim(), envPassword);
        }

        String url = null;
        String user = null;
        String password = null;

        BufferedReader reader = null;
        try {
            reader = new BufferedReader(new FileReader("db.properties"));
            String line;
            while ((line = reader.readLine()) != null) {
                line = line.trim();
                int pos = line.indexOf("=");
                if (line.startsWith("#") || pos == -1) {
                    continue;
                }
                String key = line.substring(0, pos).trim();
                String value = line.substring(pos + 1).trim();
                if (key.equals("url")) {
                    url = value;
                } else if (key.equals("user")) {
                    user = value;
                } else if (key.equals("password")) {
                    password = value;
                }
            }
        } catch (IOException e) {
            throw new SQLException("Cannot read db.properties (and DB_URL/DB_USER/DB_PASSWORD env vars are not set): " + e.getMessage());
        } finally {
            if (reader != null) {
                try {
                    reader.close();
                } catch (IOException e) {
                }
            }
        }
        if (url == null || user == null || password == null) {
            throw new SQLException("db.properties must contain: url, user and password");
        }
        return DriverManager.getConnection(url, user, password);
    }

    public static void close(Connection conn) {
        if (conn == null) {
            return;
        }
        try {
            if (conn.isClosed()) {
                return;
            }
            if (!conn.getAutoCommit()) {
                conn.rollback();
                conn.setAutoCommit(true);
            }
            synchronized (POOL) {
                if (POOL.size() < MAX_POOL_SIZE) {
                    POOL.push(conn);
                    return;
                }
            }
        } catch (SQLException ignore) {
        }
        closeQuietly(conn);
    }

    private static void closeQuietly(Connection conn) {
        if (conn != null) {
            try {
                conn.close();
            } catch (SQLException e) {
            }
        }
    }

    public static void close(Statement st) {
        if (st != null) {
            try {
                st.close();
            } catch (SQLException e) {
            }
        }
    }

    public static void close(ResultSet rs) {
        if (rs != null) {
            try {
                rs.close();
            } catch (SQLException e) {
            }
        }
    }

    public static void rollback(Connection conn) {
        if (conn != null) {
            try {
                conn.rollback();
            } catch (SQLException e) {
            }
        }
    }
}
