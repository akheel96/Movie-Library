-- Migration: 003_add_display_name
-- Description: Add display_name column to users table

ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);
