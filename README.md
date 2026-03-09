# 🤖 AutoSocial AI

> AI-powered Chrome Extension that automatically generates and posts
> content to LinkedIn, Twitter, and Facebook using Groq AI.

**Built by Faiz — Zentic Studio**

## Features
- AI post generation via Groq (llama-3.3-70b)
- Platform-optimized content (LinkedIn/Twitter/Facebook)
- Post scheduler with best-time suggestions
- Auto Mode — daily automated posting
- Analytics tracking
- Dark UI with professional design

## Setup

### 1. Backend
```bash
npm install
npm start
```

### 2. Extension
- Open `chrome://extensions/`
- Enable Developer Mode
- Click Load Unpacked
- Select the `extension/` folder

### 3. Configure
- Click extension icon
- Go to Settings tab
- Add Groq API key from https://console.groq.com
- Add your social media profile URLs
- Click Save Settings

## Tech Stack
- Chrome Extension Manifest V3
- Node.js + Express
- Groq AI API (llama-3.3-70b-versatile)
- Chrome Storage API
- Chrome Alarms API
- node-cron

## Project Structure
```
autosocial-ai/
├── extension/
│   ├── manifest.json
│   ├── popup.html
│   ├── popup.js
│   ├── popup.css
│   ├── background.js
│   ├── content.js
│   └── icons/
├── backend/
│   ├── server.js
│   ├── groqClient.js
│   ├── scheduler.js
│   └── analytics.js
└── .env
```

## API Endpoints
| Method | Route | Description |
|--------|-------|-------------|
| GET | /health | Server status |
| POST | /generate | Generate AI post |
| POST | /post | Log a post |
| POST | /schedule | Add to queue |
| GET | /queue | View post queue |
| GET | /analytics | View analytics |
| POST | /analyze | Analyze profile |