const express = require('express');
const nodemailer = require('nodemailer');
require('dotenv').config();
const cron = require('node-cron');
const fetch = require('node-fetch');
const config = require('./config');

// ---------------------------------------------------------------------------
// Validate required environment variables
// ---------------------------------------------------------------------------
const requiredEnvVars = ['SENDER_EMAIL', 'SENDER_PASSWORD', 'RECIPIENT_EMAIL'];
const missing = requiredEnvVars.filter((v) => !process.env[v]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  console.error('Create a .env file — see .env.example for reference.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Email transporter (created once, reused for every notification)
// ---------------------------------------------------------------------------
const transporter = nodemailer.createTransport({
  service: config.email.service,
  auth: {
    type: 'login',
    user: config.email.senderEmail,
    pass: config.email.senderPassword,
  },
});

// ---------------------------------------------------------------------------
// State map for duplicate-notification suppression.
// Key: site name  →  Value: true if the alert condition was active on the
//                     previous check (so we don't re-send).
// On server restart the map is empty → first match will always notify.
// ---------------------------------------------------------------------------
const alertState = new Map();

// ---------------------------------------------------------------------------
// Send notification email for a specific site
// ---------------------------------------------------------------------------
const sendNotificationEmail = (site) => {
  const mailOptions = {
    from: config.email.senderEmail,
    to: config.email.recipientEmail,
    subject: `Website Alert: ${site.name}`,
    text: `A change has been detected on "${site.name}".\n\nURL: ${site.url}`,
  };

  transporter.sendMail(mailOptions, (error, info) => {
    if (error) {
      console.error(`[${site.name}] Error sending email:`, error.message);
    } else {
      console.log(`[${site.name}] Email notification sent: ${info.response}`);
    }
  });
};

// ---------------------------------------------------------------------------
// Check a single site
// ---------------------------------------------------------------------------
const checkSite = async (site) => {
  const now = new Date().toLocaleTimeString();
  console.log(`[${now}] Checking "${site.name}" — ${site.url}`);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.fetchTimeout);

    const response = await fetch(site.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
    });
    clearTimeout(timeout);

    if (!response.ok) {
      console.warn(`[${site.name}] HTTP ${response.status} ${response.statusText} (still checking body)`);
    }

    const html = await response.text();
    const found = html.includes(site.searchText);

    // Determine if we should alert
    const shouldAlert = site.notifyWhenFound ? found : !found;
    const prevState = alertState.get(site.name) || false;

    if (shouldAlert && !prevState) {
      // Condition just became true → send notification
      console.log(`[${site.name}] Alert condition met — sending email.`);
      sendNotificationEmail(site);
    } else if (shouldAlert) {
      console.log(`[${site.name}] Alert condition still active — already notified.`);
    } else {
      console.log(`[${site.name}] No alert condition.`);
    }

    // Update state
    alertState.set(site.name, shouldAlert);
  } catch (error) {
    if (error.name === 'AbortError') {
      console.error(`[${site.name}] Request timed out after ${config.fetchTimeout}ms`);
    } else {
      console.error(`[${site.name}] Error:`, error.message);
    }
  }
};

// ---------------------------------------------------------------------------
// Register cron jobs from config
// ---------------------------------------------------------------------------
for (const site of config.sites) {
  if (!cron.validate(site.schedule)) {
    console.error(`Invalid cron expression "${site.schedule}" for "${site.name}" — skipping.`);
    continue;
  }
  cron.schedule(site.schedule, () => checkSite(site));
  console.log(`Scheduled "${site.name}" with cron "${site.schedule}"`);
}

// ---------------------------------------------------------------------------
// Express health-check server
// ---------------------------------------------------------------------------
const app = express();

app.get('/', (req, res) => {
  res.sendStatus(200);
});

app.listen(config.port, () => {
  console.log(`Server is running on port ${config.port}`);
});
