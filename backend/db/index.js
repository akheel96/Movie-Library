const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Database configuration from environment variables or defaults
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'movie_library',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'admin',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};

const pool = new Pool(dbConfig);

// Migrations tracking table
const createMigrationsTable = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255) NOT NULL UNIQUE,
    executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`;

/**
 * Run database migrations
 * Flyway-style migration runner
 */
async function runMigrations() {
  const client = await pool.connect();
  
  try {
    console.log('📦 Starting database migrations...');
    
    // Create migrations tracking table
    await client.query(createMigrationsTable);
    
    // Get list of already executed migrations
    const { rows: executedMigrations } = await client.query(
      'SELECT filename FROM schema_migrations ORDER BY filename'
    );
    const executedSet = new Set(executedMigrations.map(m => m.filename));
    
    // Read migration files
    const migrationsDir = path.join(__dirname, 'migrations');
    
    if (!fs.existsSync(migrationsDir)) {
      console.log('⚠️ No migrations directory found, creating...');
      fs.mkdirSync(migrationsDir, { recursive: true });
      return;
    }
    
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort();
    
    if (migrationFiles.length === 0) {
      console.log('✅ No migrations to run');
      return;
    }
    
    // Run pending migrations
    let migrationsRun = 0;
    
    for (const filename of migrationFiles) {
      if (executedSet.has(filename)) {
        console.log(`  ⏭️  Skipping ${filename} (already executed)`);
        continue;
      }
      
      console.log(`  🔄 Running ${filename}...`);
      
      const filePath = path.join(migrationsDir, filename);
      const sql = fs.readFileSync(filePath, 'utf8');
      
      await client.query('BEGIN');
      
      try {
        // Execute migration
        await client.query(sql);
        
        // Record migration
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [filename]
        );
        
        await client.query('COMMIT');
        console.log(`  ✅ Completed ${filename}`);
        migrationsRun++;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`  ❌ Failed ${filename}:`, err.message);
        throw err;
      }
    }
    
    if (migrationsRun === 0) {
      console.log('✅ Database is up to date');
    } else {
      console.log(`✅ Successfully ran ${migrationsRun} migration(s)`);
    }
    
  } finally {
    client.release();
  }
}

/**
 * Initialize database connection and run migrations
 */
async function initializeDatabase() {
  try {
    // Test connection
    const client = await pool.connect();
    console.log('✅ Connected to PostgreSQL database');
    client.release();
    
    // Run migrations
    await runMigrations();
    
    return true;
  } catch (err) {
    console.error('❌ Database initialization failed:', err.message);
    console.log('⚠️ Falling back to in-memory storage');
    return false;
  }
}

/**
 * Query helper with error handling
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.DEBUG_SQL) {
      console.log('Executed query', { text, duration, rows: res.rowCount });
    }
    return res;
  } catch (err) {
    console.error('Query error:', err.message);
    throw err;
  }
}

/**
 * Transaction helper
 */
async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  query,
  withTransaction,
  initializeDatabase,
  runMigrations
};
