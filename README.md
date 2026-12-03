# RescueNet

RescueNet is an emergency incident reporting, dispatch, and response coordination platform built with the **MERN stack** (MongoDB, Express, React, Node.js) using TypeScript, along with an Expo mobile app.

## Project Structure

```text
RescueNet/
├── backend/    # MERN Backend (Node.js, Express, MongoDB/Mongoose, TypeScript)
├── frontend/   # MERN Frontend (React, Vite, Leaflet, TypeScript)
└── mobile/     # Expo + React Native + TypeScript mobile app
```

## Roles & Features

- **Citizen (`CITIZEN`)**: Register/log in, report incidents with location details, and track reported incidents.
- **Dispatcher (`DISPATCHER`)**: Monitor incoming incidents on a map, review/confirm or dismiss possible duplicates, update incident statuses, and assign response teams.
- **Response Team (`RESPONSE_TEAM`)**: View assigned incidents and update field response statuses.
- **Admin (`ADMIN`)**: Manage role promotions (promote users to Dispatcher or Response Team) and oversee all incidents and dispatches.

## Tech Stack

- **Backend**: Express 5, TypeScript, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`
- **Frontend**: React 19, TypeScript, Vite, Axios, Leaflet
- **Mobile**: Expo (~58), React Native, TypeScript

## Getting Started

### Prerequisites

- Node.js (LTS recommended) and npm
- MongoDB instance (local or MongoDB Atlas)

### 1. Backend Setup

```bash
cd backend
npm install
```

Create a `backend/.env` file with your environment variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Start the development server:

```bash
npm run dev
```

The API runs on `http://localhost:5000` by default (with CORS configured for `http://localhost:5173`).

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The web app runs on `http://localhost:5173`.

### 3. Mobile Setup

```bash
cd mobile
npm install
npm start
```

Use the Expo CLI options (`--android`, `--ios`, `--web`, or Expo Go) to launch the mobile app.

## API Routes Overview

- **Health**: `/api`
- **Auth & Users**: `/api/auth` (`POST /register`, `POST /login`, `PATCH /promote-dispatcher`, `PATCH /promote-response-team`, `GET /response-teams`)
- **Incidents**: `/api/incidents` (CRUD, status updates, team assignment, `/my-assigned`, `/possible-duplicates`, duplicate confirmation/dismissal)
