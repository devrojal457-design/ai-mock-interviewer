# PrepRoom: AI Mock Interviewer

Practise a 5-question interview for any job role and get a scored report with better answers.

## Features
- Questions based on role, experience, round type and your resume or job description
- Type or speak your answers (mic needs a browser with speech recognition, such as Chrome)
- Scored report with strengths, weak areas and better answers
- Last 5 attempts saved in your browser
- Demo mode without an API key

## Stack
React (Vite), Node.js, Express, Gemini API

## Run locally
Needs Node.js 20.19 or newer.

    npm install
    cp .env.example .env    # then add your GEMINI_API_KEY
    npm run dev

Open http://localhost:5173

## Deploy on Render
New > Web Service > connect this repo.
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Environment variable: `GEMINI_API_KEY`

## Limits
No login or database. AI scores are practice guidance, not a hiring judgment.
