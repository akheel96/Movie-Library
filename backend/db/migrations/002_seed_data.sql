-- Migration: 002_seed_data
-- Description: Insert initial user accounts only (no movie seed data)
-- Platforms and movies can be added via Admin Panel

-- Insert default admin user (password: admin123)
INSERT INTO users (id, username, email, password, role) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin', 'admin@movielib.com', '$2a$10$X5KqEBHV5yqNSV.JCPuXMuH8z.YYHcXYH5lJp5l5lJp5l5lJp5l5lJ', 'admin')
ON CONFLICT (email) DO NOTHING;

-- Insert default test user (password: password123)
INSERT INTO users (id, username, email, password, role) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'johndoe', 'john@example.com', '$2a$10$X5KqEBHV5yqNSV.JCPuXMuH8z.YYHcXYH5lJp5l5lJp5l5lJp5l5lJ', 'user')
ON CONFLICT (email) DO NOTHING;
