/**
 * Website Checker Configuration
 *
 * All monitoring settings are defined here.
 * Email credentials are loaded from environment variables (.env file).
 */

module.exports = {
  // Server port (can also be set via PORT env var)
  port: process.env.PORT || 3031,

  // Email configuration (values come from .env)
  email: {
    service: 'gmail',
    senderEmail: process.env.SENDER_EMAIL,
    senderPassword: process.env.SENDER_PASSWORD,
    recipientEmail: process.env.RECIPIENT_EMAIL,
  },

  // Timeout for HTTP requests in milliseconds
  fetchTimeout: 30000,

  /**
   * Sites to monitor.
   * Each entry defines one monitoring job.
   *
   * Properties:
   *   name          - Human-readable label (used in email subject & logs)
   *   url           - The full URL to fetch
   *   schedule      - Cron expression (e.g. '* /5 * * * *' = every 5 minutes)
   *   searchText    - Text to search for in the page HTML
   *   notifyWhenFound
   *       true  → send alert when searchText IS found on the page
   *       false → send alert when searchText is NOT found on the page
   */
  sites: [
    // Add more sites here:
    // {
    //   name: 'Example Site',
    //   url: 'https://example.com/page',
    //   schedule: '*/5 * * * *',
    //   searchText: 'some phrase to look for',
    //   notifyWhenFound: false,
    // },
  ],
};
