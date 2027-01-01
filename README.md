# WA Keuangan Bot (Keuangan AI v5.0)

Automated personal and business finance tracker powered by WhatsApp chat/voice messages, Groq AI, Google Apps Script, and Google Sheets — complete with an interactive web dashboard and automatic PDF invoices stored in Google Drive.

<!-- Replace with actual screenshots once uploaded to docs/ or GitHub -->
<!-- ![Dashboard Preview](docs/dashboard-preview.png) -->

---

## Features

- **WhatsApp Chat & Voice Logging:** Record income and expenses naturally via WhatsApp using `@whiskeysockets/baileys` and QR authentication.
- **AI Parsing (Groq API):** Automatically extracts categories, amounts, and transaction notes from text or voice input.
- **Google Sheets & Apps Script Engine (`FinanceEngine-v5.0.gs`):** Stores structured financial records directly in Google Sheets with automatic active-spreadsheet detection and optimized sheet updates.
- **Interactive Web Dashboard (`app/`):** Responsive wide-layout financial dashboard with live Apps Script health checks, URL validation, and connection status monitoring.
- **Automated PDF Invoices:** Generates and stores PDF invoices directly in Google Drive.

---

## Tech Stack

- **Runtime & Bot:** Node.js (ES Modules), `@whiskeysockets/baileys`, `axios`, `pino`, `qrcode-terminal`, `dotenv`
- **AI & Automation:** Groq API, Google Apps Script (`google-apps-script/`)
- **Storage & Output:** Google Sheets, Google Drive (PDF Invoices)
- **Frontend Dashboard:** HTML/CSS/JavaScript served via `serve`

---

## Project Structure

```text
wa-keuangan-bot/
├── app/                   # Interactive financial web dashboard
├── google-apps-script/    # FinanceEngine-v5.0.gs backend script for Google Sheets
├── index.js               # WhatsApp bot entry point (Baileys)
├── .env.example           # Environment variable template
├── PANDUAN_SETUP.md       # Step-by-step setup guide (Bahasa Indonesia)
└── package.json
```

---

## Quick Start

1. **Clone & install dependencies:**
   ```bash
   git clone https://github.com/ArgyTataMaulana/wa-keuangan-bot.git
   cd wa-keuangan-bot
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your Google Apps Script Web App URL and required tokens.
   ```bash
   cp .env.example .env
   ```

3. **Set up Google Sheets & Apps Script:**
   Follow the full step-by-step guide in [`PANDUAN_SETUP.md`](./PANDUAN_SETUP.md) to deploy `google-apps-script/FinanceEngine-v5.0.gs` and configure Script Properties (Groq API key, Spreadsheet ID).

4. **Run the WhatsApp bot:**
   ```bash
   npm start
   # or with auto-reload during development:
   npm run dev
   ```
   Scan the QR code printed in the terminal using WhatsApp Linked Devices.

5. **Run the Web Dashboard (optional):**
   ```bash
   npm run app
   ```
   Open `http://localhost:3000` in your browser.
