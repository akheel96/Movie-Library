// Predefined movie data - Start with empty collection
// Movies can be added via Admin Panel or OMDB import
const movies = [];

// Predefined users with one admin (passwords will be hashed on server startup)
const users = [
  {
    id: "admin-1",
    username: "admin",
    email: "admin@movielib.com",
    password: "admin123", // Will be hashed on startup
    role: "admin",
    createdAt: "2024-01-01T00:00:00.000Z",
    watchlist: [],
    watched: []
  },
  {
    id: "user-1",
    username: "johndoe",
    email: "john@example.com",
    password: "password123", // Will be hashed on startup
    role: "user",
    createdAt: "2024-01-15T00:00:00.000Z",
    watchlist: [],
    watched: []
  }
];

module.exports = { movies, users };
