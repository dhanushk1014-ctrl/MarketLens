# MarketLens – Competitor & Market Research Intelligence Platform

MarketLens is a web-based platform designed to help businesses research, manage, and compare competitors. It provides a centralized workspace to organize competitor information, analyse services, record research findings, and identify potential market opportunities.

## Features

- **Competitor Management:** Add, view, edit, and delete competitor profiles.
- **Service Comparison:** Compare services offered by different companies.
- **Website Information Extraction:** Extract publicly available company information from websites.
- **Research Workspace:** Create and manage competitor research notes.
- **Industry & Trend Analysis:** Organize competitors by industry, service categories, and technology trends.
- **Opportunity Register:** Identify and track potential market opportunities.
- **Dashboard & Reports:** View competitor statistics and generate reports.
- **AI-Powered Insights:** Generate competitor summaries and market opportunity suggestions.
- **AI Competitor Discovery:** Search for companies using Tavily and analyse search results using Gemini.

## Technology Stack

**Frontend**
- React
- TypeScript
- Vite
- CSS

**Backend**
- Node.js
- Express.js

**Database**
- PostgreSQL
- Prisma ORM

**AI & Search**
- Google Gemini API
- Tavily Search API

## Project Structure

```text
MarketLens/
├── backend/
│   ├── prisma/
│   ├── server.js
│   ├── prismaClient.js
│   └── package.json
│
└── frontend/
    ├── src/
    ├── index.html
    └── package.json
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/dhanushk1014-ctrl/MarketLens.git
cd MarketLens
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder and configure:

```env
DATABASE_URL="your-postgresql-connection-string"
GEMINI_API_KEY="your-gemini-api-key"
TAVILY_API_KEY="your-tavily-api-key"
```

Start the backend:

```bash
npm start
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file:

```env
VITE_API_URL="http://localhost:5000"
```

Start the frontend:

```bash
npm run dev
```

## Deployment

- Frontend: Vercel
- Backend: Render
- Database: PostgreSQL (Neon)

## Security

- API keys and database credentials are stored in environment variables.
- Never commit `.env` files or expose secret credentials.
- Website extraction is limited to publicly accessible information.

## Project Status

MarketLens is an ongoing full-stack development project developed as part of an internship.

## Author

Developed as an internship project at BASIXERA TECH.
