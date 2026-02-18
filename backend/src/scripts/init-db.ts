import pool from '../config/database';

const schema = `
--Drop existing tables (if exists)
DROP TABLE IF EXISTS reservations;

--Create main reservations table
CREATE TABLE reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name VARCHAR (100) NOT NULL,
    last_name VARCHAR (100) NOT NULL,
    phone VARCHAR (20) NOT NULL,
    reservation_time TIMESTAMP NOT NULL,
    pin VARCHAR (6) UNIQUE NOT NULL,
    status VARCHAR (20) DEFAULT 'pending',
    confirmed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_reservation_time ON reservations (reservation_time);
CREATE INDEX idx_pin ON reservations (pin);
`;

async function initDatabase() {
    try{
        console.log('===== Initializing database schema =====');

        await pool.query(schema);
        
        console.log('===== Database schema initialized successfully =====');
        process.exit(0);
    } catch (error) {
        console.error(`===== Error initializing database schema: ${error} =====`);
        process.exit(1);
    }
}

initDatabase();