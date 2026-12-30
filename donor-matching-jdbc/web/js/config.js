/**
 * Backend API configuration.
 * - Locally (localhost / 127.0.0.1): uses relative paths ("") to talk to ApiServer on the same origin.
 * - Production (Vercel): talks to your deployed Render backend URL.
 *
 * After deploying your backend on Render, replace the placeholder URL below
 * with your actual Render URL (no trailing slash), then commit & push to GitHub.
 */
window.APP_CONFIG = {
  API_BASE_URL:
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
      ? ""
      : "https://emergency-blood-donor-matching-network.onrender.com"
};
