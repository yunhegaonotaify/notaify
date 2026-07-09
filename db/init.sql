-- Enables pgvector on a fresh Postgres instance.
-- Application schema (tables) is introduced in later phases.
CREATE EXTENSION IF NOT EXISTS vector;
