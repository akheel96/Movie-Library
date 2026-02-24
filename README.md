# Movie Library Application

A full-stack movie library application similar to IMDB, featuring Indian movies with user authentication, reviews, ratings, and OTT streaming links.

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Technology Stack](#technology-stack)
- [Features](#features)
- [Project Structure](#project-structure)
- [API Documentation](#api-documentation)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Default Credentials](#default-credentials)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                         │
│                         Port: 3000                               │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │   Pages     │  │ Components  │  │     Context (Auth)      │  │
│  │ - Home      │  │ - Navbar    │  │ - User State            │  │
│  │ - Login     │  │ - MovieCard │  │ - Watchlist/Watched     │  │
│  │ - Register  │  │ - Footer    │  │ - Auth Functions        │  │
│  │ - Movie     │  └─────────────┘  └─────────────────────────┘  │
│  │   Detail    │                                                 │
│  │ - Admin     │  ┌─────────────────────────────────────────┐   │
│  │   Panel     │  │           Axios HTTP Client             │   │
│  │ - Watchlist │  │    (Base URL: http://localhost:5000)    │   │
│  │ - Watched   │  └─────────────────────────────────────────┘   │
│  │ - Profile   │                                                 │
│  └─────────────┘                                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ REST API (JSON)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        Backend (Express.js)                      │
│                         Port: 5000                               │
├─────────────────────────────────────────────────────────────────┤
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                      Middleware                            │  │
│  │  - CORS (Cross-Origin Resource Sharing)                    │  │
│  │  - JSON Body Parser                                        │  │
│  │  - JWT Authentication Middleware                           │  │
│  │  - Admin Role Check Middleware                             │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │  Auth       │  │  Movies     │  │      Reviews            │  │
│  │  Routes     │  │  Routes     │  │      Routes             │  │
│  │ /api/auth/* │  │ /api/movies │  │ /api/movies/:id/reviews │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│                                                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │  Watchlist  │  │  Watched    │  │      OMDB API           │  │
│  │  Routes     │  │  Routes     │  │      Integration        │  │
│  │/api/watchlist│ │ /api/watched│  │    /api/omdb/*          │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                 In-Memory Data Store                       │  │
│  │  - moviesCollection (Array)                                │  │
│  │  - usersCollection (Array)                                 │  │
│  │  - reviewsCollection (Embedded in movies)                  │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ External API Call
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     OMDB API (omdbapi.com)                       │
│          Movie Database for Search and Import Feature            │
└─────────────────────────────────────────────────────────────────┘
```

---

## Technology Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| React 18 | UI Library |
| Vite | Build Tool & Dev Server |
| React Router v6 | Client-side Routing |
| Axios | HTTP Client |
| CSS3 | Styling (Custom CSS Variables) |

### Backend
| Technology | Purpose |
|------------|---------|
| Node.js | Runtime Environment |
| Express.js | Web Framework |
| JWT (jsonwebtoken) | Authentication Tokens |
| bcryptjs | Password Hashing |
| uuid | Unique ID Generation |
| cors | Cross-Origin Resource Sharing |
| PostgreSQL | Database (optional, with in-memory fallback) |
| pg (node-postgres) | PostgreSQL client for Node.js |

### External APIs
| API | Purpose |
|-----|---------|
| OMDB API | Movie database search and import |

---

## Features

### 1. User Authentication
- **Register**: New users can create accounts
- **Login**: JWT-based authentication with 24-hour token expiry
- **Role-based Access**: Admin and regular user roles
- **Password Security**: Passwords hashed using bcrypt
- **Quick Login**: Test login buttons for demo accounts

### 2. Movie Management

#### For All Users (Public)
- Browse all movies with poster, title, year, and ratings
- Search movies by title, director, or cast
- Filter by:
  - Genre (Action, Drama, Thriller, etc.)
  - Language (Hindi, Telugu, Tamil, etc.)
  - Year
  - Rating (min/max)
- Sort by rating, year, or title

#### For Admin Users
- **Add Movies Manually**: Full form with all movie details
- **Search & Import from OMDB**: 
  - Search movies from OMDB database
  - Preview movie details before importing
  - Add streaming links during import
- **Edit Movies**: Update any movie information
- **Delete Movies**: Remove movies from collection
- **Manage Platforms**: Add/edit streaming platforms with custom icons (emoji or URL)

### 3. Dual Rating System

Each movie displays two separate ratings:
- **IMDB Rating**: Rating from the movie database (OMDB/predefined)
- **User Rating**: Average rating from user reviews

```
┌─────────────────────┐  ┌─────────────────────┐
│   IMDB Rating       │  │   User Rating       │
│   ★ 8.4/10          │  │   ★ 7.8/10          │
│                     │  │   (23 reviews)      │
└─────────────────────┘  └─────────────────────┘
```

### 4. User Reviews & Ratings
- Write reviews with:
  - Rating (1-10 scale with 0.5 increments)
  - Title (optional)
  - Review content (minimum 10 characters)
- Edit your own reviews
- Delete your own reviews
- Mark reviews as "Helpful"
- One review per user per movie

### 5. Watchlist & Watched Features
- **Watchlist**: Save movies to watch later
- **Watched**: Mark movies as watched
- View dedicated pages for both lists
- Visual badges on movie cards

### 6. OTT Streaming Links & YouTube Trailers
- Each movie can have multiple streaming platform links
- Supported platforms: Netflix, Amazon Prime, Hotstar, ZEE5, Disney+, Sony LIV, JioCinema, etc.
- Direct links to watch the movie
- **YouTube Trailer Integration**: Add YouTube video URLs that display as embedded players
- Platform icons support both emoji and custom image URLs

### 7. Instagram-Style Profile Page
- **Profile Header**: Display name, username, avatar, cover photo
- **Stats**: Movies watched, followers, following counts
- **Bio**: Favorite actors and directors display
- **Activity Feed**: Recent reviews and ratings
- **Shelves**: Custom movie collections
- **Avatar Customization**:
  - Upload custom image with cropping
  - Enter image URL
  - Choose from 12 pre-defined DiceBear avatars
- **Cover Photo**: Upload with image cropping support
- **Display Name**: Editable display name (shows @username below)

### 8. Social Features
- **Follow System**: Follow/unfollow other users
- **Find Friends**:
  - Search users by username
  - Suggested users list (users you don't follow yet)
  - Shows movie count and follower stats
- **Followers/Following Modal**: View and navigate to user profiles
- **Activity Feed**: See what users you follow are watching and reviewing

### 9. Shelves (Custom Collections)
- Create unlimited custom movie shelves
- Add movies to shelves from movie details page
- Public/Private shelf visibility
- Edit shelf name and description
- Share shelves with other users

### 10. Favorites System
- **Favorite Actors**: Add from movie cast
- **Favorite Directors**: Add from movie director
- **Favorite Movies**: Heart button on movie cards
- Quick access in Discovery page

### 11. Discovery Page
- **Collections**: Curated movie collections by genre/theme
- **Personalized Recommendations**: Based on watched/rated movies
- **Your Favorites**: Quick access to favorite movies, actors, directors
- **Your Shelves**: View and manage custom shelves
- **Social Feed**: Activity from users you follow

### 12. Settings Page
- **Profile Settings**: Avatar preview, redirect to profile for editing
- **Privacy Settings**: Profile visibility, show in search
- **Notification Preferences**: Email/push notifications toggle
- **Security**: Change password
- **Account Management**: Logout option

### 13. Responsive Design
- Mobile-first responsive layout
- Adaptive navigation for different screen sizes
- Touch-friendly interactions
- Optimized movie grid layouts

---

## Project Structure

```
Movie-Library/
├── backend/
│   ├── server.js          # Main Express server with all routes
│   ├── data.js            # Predefined movies and users data
│   ├── package.json       # Backend dependencies
│   └── db/
│       └── migrations/    # PostgreSQL migration files
│           ├── 001_schema.sql     # Database schema
│           └── 002_seed_data.sql  # Sample data
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx        # Main app with AuthContext provider
│   │   ├── main.jsx       # React entry point
│   │   ├── index.css      # Global styles (dark theme, responsive)
│   │   │
│   │   ├── components/
│   │   │   ├── Navbar.jsx       # Navigation bar with user profile
│   │   │   ├── MovieCard.jsx    # Movie card with favorite/watchlist
│   │   │   ├── ImageCropper.jsx # Image upload with cropping
│   │   │   └── Footer.jsx       # Footer component
│   │   │
│   │   └── pages/
│   │       ├── Home.jsx         # Movie browsing page
│   │       ├── Login.jsx        # Login with test accounts
│   │       ├── Register.jsx     # Registration page
│   │       ├── MovieDetail.jsx  # Movie view with reviews, trailer
│   │       ├── AdminPanel.jsx   # Admin dashboard, platform mgmt
│   │       ├── Profile.jsx      # Instagram-style profile page
│   │       ├── Settings.jsx     # User settings page
│   │       ├── Discovery.jsx    # Collections & recommendations
│   │       ├── Watchlist.jsx    # User's watchlist
│   │       └── WatchedList.jsx  # User's watched movies
│   │
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore             # Git ignore rules
└── README.md              # This file
```

---

## API Documentation

### Authentication Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/login` | Login user | No |
| GET | `/api/auth/profile` | Get current user | Yes |

#### Register Request Body:
```json
{
  "username": "string",
  "email": "string",
  "password": "string (min 6 chars)"
}
```

#### Login Request Body:
```json
{
  "email": "string",
  "password": "string"
}
```

### Movie Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/movies` | Get all movies (with filters) | No |
| GET | `/api/movies/:id` | Get single movie | No |
| POST | `/api/movies` | Add new movie | Admin |
| PUT | `/api/movies/:id` | Update movie | Admin |
| DELETE | `/api/movies/:id` | Delete movie | Admin |

#### Query Parameters for GET /api/movies:
- `search` - Search in title, director, cast, description
- `genre` - Filter by genre
- `language` - Filter by language
- `year` - Filter by year
- `minRating` - Minimum rating filter
- `maxRating` - Maximum rating filter
- `sortBy` - Sort options: `rating`, `rating_asc`, `year`, `year_asc`, `title`, `title_desc`

### Review Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/movies/:id/reviews` | Get movie reviews | No |
| POST | `/api/movies/:id/reviews` | Add review | Yes |
| PUT | `/api/movies/:id/reviews/:reviewId` | Update review | Yes (owner) |
| DELETE | `/api/movies/:id/reviews/:reviewId` | Delete review | Yes (owner/admin) |
| POST | `/api/movies/:id/reviews/:reviewId/helpful` | Toggle helpful vote | Yes |

#### Add Review Request Body:
```json
{
  "rating": 8.5,
  "title": "Great movie! (optional)",
  "content": "Review text (min 10 chars)"
}
```

### OMDB Integration Endpoints (Admin Only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/omdb/search?query=&year=` | Search OMDB |
| GET | `/api/omdb/movie/:imdbId` | Get movie details |
| POST | `/api/omdb/import` | Import movie to collection |

#### Import Movie Request Body:
```json
{
  "imdbId": "tt1234567",
  "streamingLinks": [
    { "platform": "Netflix", "url": "https://..." }
  ]
}
```

### Watchlist Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/watchlist` | Get user's watchlist | Yes |
| POST | `/api/watchlist/:movieId` | Add to watchlist | Yes |
| DELETE | `/api/watchlist/:movieId` | Remove from watchlist | Yes |

### Watched Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/watched` | Get user's watched list | Yes |
| POST | `/api/watched/:movieId` | Mark as watched | Yes |
| DELETE | `/api/watched/:movieId` | Remove from watched | Yes |

### Utility Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/genres` | Get all genres |
| GET | `/api/languages` | Get all languages |
| GET | `/api/years` | Get all years |
| GET | `/api/platforms` | Get all streaming platforms |
| GET | `/api/stats` | Get statistics |
| GET | `/api/admin/users` | Get all users (Admin only) |

---

## Getting Started

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Installation

1. **Clone/Download the project**

2. **Install Backend Dependencies**
```bash
cd backend
npm install
```

3. **Install Frontend Dependencies**
```bash
cd frontend
npm install
```

### Running the Application

1. **Start Backend Server**
```bash
cd backend
node server.js
```
Server runs at: http://localhost:5000

2. **Start Frontend Development Server**
```bash
cd frontend
npm run dev
```
Application runs at: http://localhost:3000

---

## Configuration

### Backend Configuration (server.js)

```javascript
const PORT = 5000;                    // Server port
const JWT_SECRET = 'your-secret';     // JWT signing key
const OMDB_API_KEY = '91faf265';       // OMDB API key
```

### Frontend Configuration (vite.config.js)

```javascript
server: {
  port: 3000,
  proxy: {
    '/api': 'http://localhost:5000'   // API proxy to backend
  }
}
```

### Getting Your Own OMDB API Key
1. Visit http://www.omdbapi.com/apikey.aspx
2. Request a free API key
3. Replace `OMDB_API_KEY` in `server.js`

---

## Database Configuration

The application supports multiple data storage modes:

### Option 1: In-Memory Storage (Default - No Setup Required)
No database configuration required. The application automatically falls back to in-memory storage when PostgreSQL is unavailable.

**Important:** Data is stored in memory and will be **lost when the server restarts**.

This mode is perfect for:
- Quick testing and development
- Demos and presentations
- Learning the application

### Option 2: PostgreSQL with Docker (Easiest for Persistence)

Run PostgreSQL in Docker with a single command:

```bash
# Start PostgreSQL container
docker run -d \
  --name movie-library-db \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=movie_library \
  -p 5432:5432 \
  -v movie_library_data:/var/lib/postgresql/data \
  postgres:14

# Stop the container
docker stop movie-library-db

# Start again later
docker start movie-library-db
```

The `-v movie_library_data:/var/lib/postgresql/data` creates a persistent volume, so your data survives container restarts.

### Option 3: PostgreSQL Native Installation (Production)

#### Prerequisites
- PostgreSQL 14 or higher installed
- A database created for the application

#### Installation Steps

1. **Install PostgreSQL**
   - Windows: Download from https://www.postgresql.org/download/windows/
   - Mac: `brew install postgresql`
   - Linux: `sudo apt install postgresql`

2. **Create Database**
```sql
-- Connect to PostgreSQL
psql -U postgres

-- Create database
CREATE DATABASE movie_library;

-- Create user (optional)
CREATE USER movielib_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE movie_library TO movielib_user;
```

3. **Configure Environment Variables**

Create a `.env` file in the `backend` folder:
```env
# Database Configuration
DATABASE_URL=postgres://username:password@localhost:5432/movie_library
# Or use individual variables:
DB_HOST=localhost
DB_PORT=5432
DB_NAME=movie_library
DB_USER=postgres
DB_PASSWORD=your_password

# Optional: Force database mode
USE_DATABASE=true
```

4. **Run Migrations**

The application automatically runs migrations on startup. Migrations are located in `backend/db/migrations/`:
- `001_schema.sql` - Creates tables and indexes
- `002_seed_data.sql` - Optional sample data

#### Database Schema

```
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│      users       │     │      movies      │     │     reviews      │
├──────────────────┤     ├──────────────────┤     ├──────────────────┤
│ id (PK)          │     │ id (PK)          │     │ id (PK)          │
│ username         │     │ imdb_id          │     │ movie_id (FK)    │
│ email (UNIQUE)   │     │ title            │     │ user_id (FK)     │
│ password_hash    │     │ year             │     │ rating           │
│ role             │     │ genre[]          │     │ title            │
│ avatar_url       │     │ director         │     │ content          │
│ cover_url        │     │ cast[]           │     │ created_at       │
│ bio              │     │ language         │     │ updated_at       │
│ created_at       │     │ rating           │     └──────────────────┘
│ watchlist[]      │     │ poster_url       │
│ watched[]        │     │ streaming_links[]│     ┌──────────────────┐
│ shelves[]        │     │ trailer_url      │     │    platforms     │
│ favorite_actors[]│     │ created_at       │     ├──────────────────┤
│ favorite_dirs[]  │     └──────────────────┘     │ id (PK)          │
│ favorite_movies[]│                              │ name             │
└──────────────────┘     ┌──────────────────┐     │ icon             │
                         │     shelves      │     │ icon_url         │
                         ├──────────────────┤     │ color            │
                         │ id (PK)          │     │ url              │
                         │ user_id (FK)     │     │ active           │
                         │ name             │     └──────────────────┘
                         │ description      │
                         │ movie_ids[]      │
                         │ is_public        │
                         │ created_at       │
                         └──────────────────┘
```

#### Connecting to the Database

**Using pgAdmin:**
1. Open pgAdmin
2. Right-click "Servers" → "Register" → "Server"
3. Enter connection details:
   - Host: localhost
   - Port: 5432
   - Database: movie_library
   - Username: postgres

**Using psql CLI:**
```bash
psql -h localhost -p 5432 -U postgres -d movie_library
```

**Using Database URL:**
```
postgres://username:password@host:port/database_name
```

#### Troubleshooting Database Connection

| Issue | Solution |
|-------|----------|
| Connection refused | Ensure PostgreSQL service is running |
| Authentication failed | Check username/password in .env |
| Database does not exist | Create it with `CREATE DATABASE movie_library;` |
| Permission denied | Grant privileges to the user |

---

## Default Credentials

### Admin Account
- **Email**: admin@movielib.com
- **Password**: admin123
- **Privileges**: Full access to add/edit/delete movies, import from OMDB

### Test User Account
- **Email**: john@example.com
- **Password**: password123
- **Privileges**: View movies, add reviews, manage watchlist/watched

---

## Data Model

### Movie Schema
```javascript
{
  id: "uuid",
  imdbId: "string (optional)",      // IMDB ID if imported
  title: "string",
  year: "number",
  genre: ["string"],
  language: "string",
  director: "string",
  cast: ["string"],
  imdbRating: "number",             // Rating from OMDB/predefined
  userRating: "number",             // Average user rating
  reviewCount: "number",
  reviews: [ReviewSchema],
  duration: "string",
  description: "string",
  poster: "string (URL)",
  trailerUrl: "string (YouTube URL)", // YouTube trailer embed
  streamingLinks: [{
    platform: "string",
    url: "string"
  }],
  releaseDate: "string"
}
```

### User Schema
```javascript
{
  id: "uuid",
  username: "string",
  displayName: "string (optional)", // Display name shown in UI
  email: "string",
  password: "string (hashed)",
  role: "admin | user",
  avatarUrl: "string (URL)",        // Profile picture URL
  coverPhoto: "string (URL)",       // Cover photo URL
  createdAt: "ISO date string",
  watchlist: ["movieId"],
  watched: ["movieId"],
  shelves: [{                       // Custom collections
    id: "uuid",
    name: "string",
    description: "string",
    movieIds: ["movieId"],
    isPublic: "boolean",
    createdAt: "ISO date string"
  }],
  favoriteActors: ["string"],       // Favorite actors
  favoriteDirectors: ["string"],    // Favorite directors
  favoriteMovies: ["movieId"],      // Favorite movies
  followers: ["userId"],            // Users following this user
  following: ["userId"],            // Users this user follows
  settings: {
    isPublic: "boolean",
    showInSearch: "boolean",
    emailNotifications: "boolean",
    pushNotifications: "boolean"
  }
}
```

### Review Schema
```javascript
{
  id: "uuid",
  userId: "string",
  rating: "number (1-10)",
  title: "string (optional)",
  content: "string",
  createdAt: "ISO date string",
  updatedAt: "ISO date string (optional)",
  helpful: "number",
  helpfulUsers: ["userId"]
}
```

---

## Feature Implementation Details

### Authentication Flow
```
1. User submits credentials
2. Backend validates against usersCollection
3. If valid, JWT token is generated (24h expiry)
4. Token stored in localStorage on frontend
5. All authenticated requests include token in Authorization header
6. Middleware validates token and extracts user info
```

### OMDB Integration Flow
```
1. Admin clicks "Search OMDB" button
2. Enter movie title and optional year
3. Backend proxies request to OMDB API
4. Results displayed in grid format
5. Click movie to see full details
6. Add optional streaming links
7. Click "Import" to add to collection
8. Movie saved with imdbRating preserved
```

### Review System Flow
```
1. User navigates to movie detail page
2. Click "Write a Review" (if not already reviewed)
3. Select rating using slider (1-10)
4. Add optional title and required content
5. Submit review
6. Backend calculates new average userRating
7. Review appears in list
8. Other users can mark as helpful
```

---

## Notes

- **Data Persistence**: All data is stored in-memory. Restarting the server resets data to defaults.
- **API Rate Limits**: OMDB free tier has limits. Consider caching for production.
- **Security**: For production, use environment variables for secrets and implement proper HTTPS.

---

## License

This project is for educational/demo purposes.
