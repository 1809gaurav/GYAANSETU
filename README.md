<div align="center">

<img src="docs/banner.svg" alt="GyanSetu: audio-first SSC exam preparation for blind and low-vision students" width="100%">

<br>

![For](https://img.shields.io/badge/For-Blind_and_low_vision_students-F97316?style=for-the-badge&labelColor=0B2A5B)
![Exams](https://img.shields.io/badge/SSC-CGL_CHSL_MTS-15803D?style=for-the-badge&labelColor=0B2A5B)
![Languages](https://img.shields.io/badge/Voice-Hindi_and_English-F97316?style=for-the-badge&labelColor=0B2A5B)

![React](https://img.shields.io/badge/React-18-F97316?style=flat-square&logo=react&logoColor=white&labelColor=0B2A5B)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-15803D?style=flat-square&logo=typescript&logoColor=white&labelColor=0B2A5B)
![Vite](https://img.shields.io/badge/Vite-build-F97316?style=flat-square&logo=vite&logoColor=white&labelColor=0B2A5B)
![Tailwind](https://img.shields.io/badge/Tailwind-CSS-15803D?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=0B2A5B)
![Express](https://img.shields.io/badge/Express-API-F97316?style=flat-square&logo=express&logoColor=white&labelColor=0B2A5B)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-15803D?style=flat-square&logo=postgresql&logoColor=white&labelColor=0B2A5B)
![Drizzle](https://img.shields.io/badge/Drizzle-ORM-F97316?style=flat-square&logo=drizzle&logoColor=white&labelColor=0B2A5B)
![JWT](https://img.shields.io/badge/JWT-auth-15803D?style=flat-square&logo=jsonwebtokens&logoColor=white&labelColor=0B2A5B)
![Gemini](https://img.shields.io/badge/Gemini-GyanSarthi-F97316?style=flat-square&logo=googlegemini&logoColor=white&labelColor=0B2A5B)
![Vercel](https://img.shields.io/badge/Vercel-web-15803D?style=flat-square&logo=vercel&logoColor=white&labelColor=0B2A5B)
![Render](https://img.shields.io/badge/Render-API-F97316?style=flat-square&logo=render&logoColor=white&labelColor=0B2A5B)

### Study with your voice, not your eyes.

An accessible exam preparation web app: speak to move around,<br>
take quizzes, and listen to notes and exam guides.

<br>

[**Live app**](https://gyansetu-khaki.vercel.app) · [**Live preview**](#-live-preview) · [**Screenshots**](#-screenshots) · [**How it works**](#-how-it-works) · [**Architecture**](#-architecture) · [**Quick start**](#-quick-start)

<img src="docs/divider.svg" alt="" width="100%">

</div>

## ⚡ Live preview

<div align="center">
<img src="docs/live-preview.svg" alt="Animation: voice commands move the app from Home to a quiz, progress and the exam guide" width="100%">
</div>

<img src="docs/divider.svg" alt="" width="100%">

## 🖥️ Screenshots

<img src="docs/screens.svg" alt="Sliding strip of GyanSetu screens" width="100%">

<details>
<summary><b>See each screen</b></summary>

<table>
<tr><td align="center" width="33%"><img src="docs/screenshots/home.png" alt="Home screen" width="240"><br><b>Home</b></td><td align="center" width="33%"><img src="docs/screenshots/quiz-select.png" alt="Choose a quiz screen" width="240"><br><b>Choose a quiz</b></td><td align="center" width="33%"><img src="docs/screenshots/quiz-question.png" alt="Quiz question screen" width="240"><br><b>Quiz question</b></td></tr>
<tr><td align="center" width="33%"><img src="docs/screenshots/quiz-result.png" alt="Result screen" width="240"><br><b>Result</b></td><td align="center" width="33%"><img src="docs/screenshots/videos.png" alt="Video playlists screen" width="240"><br><b>Video playlists</b></td><td align="center" width="33%"><img src="docs/screenshots/notes.png" alt="Study notes screen" width="240"><br><b>Study notes</b></td></tr>
<tr><td align="center" width="33%"><img src="docs/screenshots/exam-guide.png" alt="Exam guide screen" width="240"><br><b>Exam guide</b></td><td align="center" width="33%"><img src="docs/screenshots/stats.png" alt="Study stats screen" width="240"><br><b>Study stats</b></td><td align="center" width="33%"><img src="docs/screenshots/gyansarthi.png" alt="GyanSarthi screen" width="240"><br><b>GyanSarthi</b></td></tr>
<tr><td align="center" width="33%"><img src="docs/screenshots/profile.png" alt="Profile screen" width="240"><br><b>Profile</b></td><td align="center" width="33%"><img src="docs/screenshots/login.png" alt="Sign in screen" width="240"><br><b>Sign in</b></td></tr>
</table>

</details>

<!-- Add later: docs/screenshots/quiz-hindi.png and docs/screenshots/gyansarthi-answer.png -->

<img src="docs/divider.svg" alt="" width="100%">

## 🎯 What it solves

| Problem for a blind or low-vision student | What GyanSetu does                                        |
| ----------------------------------------- | --------------------------------------------------------- |
| 👁️ **Screens need eyes**                  | Voice commands and read-aloud on the app’s pages          |
| 🗣️ **Study apps are mostly English**      | Voice commands and read-aloud in Hindi as well as English |
| 📝 **Practice is hard to do alone**       | 25-question quizzes that can be answered by voice         |
| 📚 **Notes are visual**                   | PDF notes with readable text can be listened to           |
| 🗓️ **Exam details are scattered**         | CGL, CHSL and MTS guides as short slides                  |
| ❓ **Doubts need another person**         | GyanSarthi, an AI study helper (sign-in required)         |

<img src="docs/divider.svg" alt="" width="100%">

## 🧠 How it works

<p align="center"><img src="docs/how-it-works.svg" alt="Voice control: double tap, listen, understand, act, speak back" width="100%"></p>

<details>
<summary><b>🎤 Sample voice commands</b></summary>

| Say (English) | बोलिए (Hindi) | Does                     |
| ------------- | ------------- | ------------------------ |
| start quiz    | क्विज़ शुरू करो   | Opens quiz choices       |
| next question | अगला सवाल     | Moves ahead one question |
| option A      | विकल्प ए       | Picks an answer          |
| skip          | छोड़ो          | Skips the question       |
| explain       | समझाओ         | Reads the explanation    |
| help          | मदद           | Lists commands           |

Start listening with a double tap or double click, or press J or F twice.
</details>

<img src="docs/divider.svg" alt="" width="100%">

## 🏗️ Architecture

<p align="center"><img src="docs/architecture.svg" alt="React app on Vercel, Express API on Render, PostgreSQL on Neon, Google Gemini" width="100%"></p>

**Security:** passwords are hashed with Argon2id, access tokens are short-lived and kept in memory, refresh tokens rotate in HttpOnly cookies, and the AI key stays on the server.

<img src="docs/divider.svg" alt="" width="100%">

## 🚀 Quick start

<details>
<summary><b>Setup steps</b></summary>

You need Node.js 26.15.1, npm and a PostgreSQL database.

```bash
git clone https://github.com/1809gaurav/GYAANSETU.git
cd GYAANSETU
npm ci
cp .env.example .env    # then fill in the values
npm run db:migrate
npm run db:seed
```

Run these in two terminals:

```bash
npm run dev:server    # API on http://localhost:5000
npm run dev           # web app
```

| Variable                 | Purpose                                 |
| ------------------------ | --------------------------------------- |
| `DATABASE_URL`           | PostgreSQL connection string            |
| `JWT_SECRET`             | Long random secret                      |
| `CORS_ORIGIN`            | Allowed frontend address                |
| `GEMINI_API_KEY`         | Google Gemini key, server only          |
| `GEMINI_MODEL`           | Gemini model name                       |
| `GYANSARTHI_DAILY_LIMIT` | Questions per user per day (default 10) |

Checks: `npm test`, `npm run lint`, `npm run check`, `npm run build`, `npm run build:server`.
</details>

<details>
<summary><b>Deployment</b></summary>

- **API (Render):** create a Blueprint from `render.yaml` and set the secret variables.
- **Web (Vercel):** build with `npm run build:client`, output `dist/public`. `vercel.json` sends `/api` to the Render service.
- Set `CORS_ORIGIN` on Render to the Vercel address.

</details>

<img src="docs/divider.svg" alt="" width="100%">

## 📌 Good to know

- Quiz questions are AI-drafted practice questions and are still under review.
- GyanSarthi can be wrong. Please do not share personal information with it.
- Check exam dates on [ssc.gov.in](https://ssc.gov.in).
- Voice features depend on browser support; Chrome is recommended.

## 🤝 Built with AI help

Code was written with GitHub Copilot, and planning, question drafts and documentation with Claude. GyanSarthi uses Google Gemini.
