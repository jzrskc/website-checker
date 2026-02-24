# Website Checker

A lightweight Node.js service that periodically monitors websites for text changes and sends email alerts via Gmail. Supports multiple sites, each with its own schedule and detection rule.

## Features

- **Multi-site monitoring** — watch as many URLs as you need, each on its own cron schedule
- **Simple text matching** — alert when a phrase appears (or disappears) from a page
- **Duplicate suppression** — only notifies once per condition change (no repeated emails every 5 minutes)
- **Config-driven** — all settings live in a single `config.js` file
- **Health-check endpoint** — `GET /` returns `200 OK` (useful for uptime monitors)
- **PM2 ready** — designed to run as a managed background process

## Prerequisites

- **Node.js** 18 or later
- A **Gmail account** with an [App Password](https://support.google.com/accounts/answer/185833) (regular passwords won't work with 2FA enabled)

## Installation

```bash
git clone <your-repo-url>
cd website-checker
npm install
```

## Configuration

### 1. Environment variables

Copy the example file and fill in your credentials:

```bash
cp .env.example .env
```

| Variable | Description |
|---|---|
| `SENDER_EMAIL` | Gmail address used to send alerts |
| `SENDER_PASSWORD` | Gmail App Password (16-character code) |
| `RECIPIENT_EMAIL` | Address that receives the alerts |
| `PORT` | *(optional)* Server port, defaults to `3031` |

### 2. Site monitoring rules

Open **`config.js`** and edit the `sites` array. Each entry looks like this:

```js
{
  name: 'My Website',              // label used in logs and email subject
  url: 'https://example.com/page', // URL to fetch
  schedule: '*/5 * * * *',         // cron expression (every 5 minutes)
  searchText: 'out of stock',      // text to look for in the HTML
  notifyWhenFound: false,          // false = alert when text disappears
}
```

| Property | Type | Description |
|---|---|---|
| `name` | string | Human-readable name shown in logs and emails |
| `url` | string | Full URL of the page to monitor |
| `schedule` | string | [Cron expression](https://crontab.guru/) for check frequency |
| `searchText` | string | Text to search for in the raw HTML |
| `notifyWhenFound` | boolean | `true` → alert when text **is found**; `false` → alert when text **is not found** |

### Adding a new site

Just add another object to the `sites` array in `config.js` and restart the server.

## Usage

### Run locally

```bash
# Production
npm start

# Development (auto-restart on file changes, requires Node 18+)
npm run dev
```

### Run with PM2

```bash
pm2 start server.js --name website-checker
pm2 save --force
```

#### Useful PM2 commands

```bash
pm2 list                    # show running processes
pm2 logs website-checker    # view logs
pm2 restart website-checker # restart after config changes
pm2 delete website-checker  # stop and remove
```

## How it works

1. On startup, the server validates that all required environment variables are set.
2. For each site in `config.sites`, a cron job is registered.
3. On each tick, the site's URL is fetched (with a 30-second timeout).
4. The HTML is checked for `searchText` using a simple `includes()` match.
5. If the alert condition is met **and** it wasn't already active on the previous check, an email is sent.
6. Once the condition clears, the state resets — so the next occurrence will trigger a new alert.

> **Note:** Alert state is stored in memory. If the server restarts, the first matching check will always send a notification.
