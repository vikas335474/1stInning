ALTER TABLE attendance ADD COLUMN marked_by TEXT REFERENCES users(id);
