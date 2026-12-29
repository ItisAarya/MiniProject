# Swasth-Setu: health and fitness tracking with AI insights

![React 19](https://img.shields.io/badge/react-19-61dafb) ![Flutter](https://img.shields.io/badge/flutter-3-02569b) ![Node.js + Express](https://img.shields.io/badge/node-express-339933) ![MongoDB](https://img.shields.io/badge/db-mongodb-47a248)

A full-stack health tracker built by team **DataPirates** for the HackCrypt hackathon. It pulls
activity from Google Fit and Strava, turns steps, sleep and distance into a daily health score,
writes a weekly AI summary, estimates calories from a photo of a meal, and keeps people coming
back with XP, levels, badges and a leaderboard. English, Hindi and Marathi.

<p align="center"><img src="client/flutter_01.png" width="280" alt="Dashboard screen: health score 42 out of 100 marked Poor condition, a week calendar, and step and sleep progress cards"></p>

## What it does

| Feature | How it works |
|---|---|
| Health score (0-100) | Steps 40%, sleep 30%, distance 30%, each against the user's own daily goal |
| Activity sync | Google Fit and Strava over OAuth2, mapped to one daily log per user |
| Weekly AI summary | Last 7 days sent to Llama 3.1 8B (Groq), returned as structured advice |
| Food scanner | A meal photo sent to Gemini, which estimates calories and macros |
| Gamification | +10 XP per logged day, bonuses for 8k and 12k steps, 400 kcal and 7 h sleep; level = XP / 100 + 1; 12 badges; daily top-10 |
| Smart alerts | Low activity after 6 PM, high resting heart rate, abnormal sleep, an 8 PM check-in |

Full API, database schema and algorithms: [DOCUMENTATION.md](DOCUMENTATION.md).

## Architecture

```
client-react/   React 19 + Vite + Tailwind web app (charts with Recharts)
client/         Flutter mobile app (Android / iOS)
server/         Node.js + Express REST API, MongoDB via Mongoose, JWT in an HTTP-only cookie
```

Both clients talk to the same `/api` routes: `auth`, `health`, `analytics`, `ai`, `food`,
`gamification`, `goals`, `history`, `medical`, `notifications`, `workouts`, `strava` and
`googlefit`.

## Run it locally

Needs Node.js 18+ and a MongoDB database (MongoDB Atlas's free tier works).

```bash
cp server/.env.example server/.env    # set MONGO_URI and JWT_SECRET at least
npm install
npm run install-all
npm start                             # API on :4000, web app on :5173 (proxied to the API)
```

The AI, food scanner, Strava and Google Fit features each switch on when their keys are set in
`server/.env`. For the Flutter app: `cd client && flutter pub get && flutter run`, with the API
base URL set in `client/lib/services/api_service.dart`.

## Team

Built by team DataPirates for HackCrypt. Licensed under the MIT License, as stated by the team.
