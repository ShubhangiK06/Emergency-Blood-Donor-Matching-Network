FROM eclipse-temurin:21-jdk

WORKDIR /app

# Copy Java source files, MySQL JDBC driver, and static web assets
COPY *.java ./
COPY lib ./lib
COPY web ./web

# Compile all Java source files
RUN javac -cp ".:lib/*" *.java

# Render injects the PORT environment variable at runtime
EXPOSE 8080

CMD ["java", "-cp", ".:lib/*", "ApiServer"]
