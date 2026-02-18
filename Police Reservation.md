Original Instructions:

Reservation System
Your task for today is to write a specific reservation system for users who need to book an online reservation with police authorities.
The task is divided into 2 pages – based on your speed and available time. On the 1st page you will display all reservations, sorted from oldest to newest and a small form to “confirm reservation” by inputting the PIN code.
The 2nd second will contain the Reservation Form which upon submission provides you with a PIN code that becomes valid 15 minutes before your reservation.
If this is given as a task for home, complete both pages and work out a neat, logical PIN extension algorithm. Consider the PIN valid only for limited period of time (10 – 30 minutes).
Technologies to use
Front-End Stack: Feel free to use anything you know though React is a preferred choice. For the template feel free to use any existing template.
Back-End Stack: PHP, Node, C#, Python – PHP and Node are preferred choices
Databases: MySQL / PostGres, REDIS, Mongo
Reservation Overview – Page 1
This page will need to list all the reservations made, sorted from newest to oldest. At the top there needs to be a small Form that accepts PIN and evaluates if its valid and updates your own reservation record in the list.
PIN is considered valid only when it’s submitted 15 minutes before the reservation. You will need to consider the queuing scenario as In such a case the PIN must be automatically extended by the system. You will need to write an algorithm that determines the potential queuing and extends the validity of PIN.
Consider a situation where you arrive to the station but there is a large queuing and you cannot input your PIN because there are many people ahead of you and since their IT didn’t place the PIN machine right at the entrance you have to account for your PIN expiration to be prolonged if PINs inserted before you were within short time ranges and possibly with incremental delays.
Reservation Form – Page 2
Page must consist of a form which accepts:
First Name
Last Name
Phone Number
Time of Reservation
Upon submitting the form the PIN code will be returned to you. The pin code will become active 15 minutes prior to your meeting.
You may or may not add Validation for individual fields and the time of reservation based on the existing reservations.
You don’t have to verify the race conditions as part of this requirement either.

# Plan: Police Reservation System with Queue-Aware PIN Validation

This system will have a React frontend and Node.js backend with PostgreSQL for data persistence and Redis for real-time PIN session management. The key challenge is the queue detection algorithm that extends PIN validity when multiple people are waiting in line. The system will track PIN submission timing patterns to automatically extend validity windows, preventing valid PINs from expiring while users wait their turn.

## Steps

1. **Project Setup & Structure**
    - Initialize Node.js backend with Express, PostgreSQL (pg package), Redis client, and CORS
    - Initialize React frontend with Vite or Create React App, React Router, Axios for API calls
    - Create folder structure: `/backend` (routes, controllers, services, models, middleware, config) and `/frontend` (components, pages, services, utils)

2. **Database Schema Design**
    - PostgreSQL table `reservations`: id (UUID), first_name, last_name, phone, reservation_time (timestamp), pin (6-digit string), status (pending/confirmed/expired), confirmed_at (timestamp), created_at, updated_at
    - Add indexes on reservation_time and pin for fast lookups
    - Redis keys: `pin:{pin_code}` (stores reservation_id with TTL), `queue:submissions` (sorted set tracking PIN submission timestamps), `pin:extended:{reservation_id}` (tracks extensions)

3. **Backend Core Services**
    - `PinGenerator`: Generate unique 6-digit PIN codes, check uniqueness against database
    - `PinValidator`: Check if PIN is active (15 min before reservation), validate against Redis cache, handle expiration logic
    - `QueueDetector`: Implement algorithm to detect queuing based on PIN submission patterns within 60-second windows
    - `ReservationService`: CRUD operations for reservations, integrate with PIN services

4. **Queue Detection Algorithm Implementation**
    - On each PIN submission, record timestamp in Redis sorted set with score as Unix timestamp
    - Fetch all PIN submissions from last 5 minutes
    - Analyze pattern: if N submissions occur within 60-second intervals consecutively, classify as queue scenario
    - Calculate extension: for each queued person, add grace period (e.g., 2-3 minutes per person in queue detected)
    - Apply extension to all subsequent pending PINs that haven't been confirmed yet
    - Store extension data in Redis to prevent duplicate extensions

5. **Backend API Endpoints**
    - POST `/api/reservations`: Create reservation (validate time, generate PIN, return PIN in response)
    - GET `/api/reservations`: List all reservations sorted newest to oldest
    - POST `/api/reservations/confirm`: Accept PIN, validate timing and queue extensions, update status to confirmed
    - GET `/api/reservations/validate-time`: Check if reservation time is available (optional conflict prevention)

6. **Background Jobs with node-cron**
    - Job every 1 minute: Check reservations approaching activation time (15 min before), add PINs to Redis with appropriate TTL
    - Job every 30 seconds: Clean up expired PIN entries from Redis
    - Job to sync Redis and PostgreSQL states for confirmed reservations

7. **Frontend Page 1: Reservation Overview**
    - Component `ReservationList`: Fetch and display reservations in table/card format, sorted newest to oldest
    - Display: Name, Phone, Reservation Time, Status, PIN (masked for pending, shown for confirmed)
    - Component `PinConfirmForm`: Input field for PIN, submit button, error/success messages
    - On successful PIN confirmation, refresh reservation list to show updated status
    - Show visual feedback: active PINs highlighted, expired grayed out, confirmed with checkmark

8. **Frontend Page 2: Reservation Form**
    - Form fields: First Name (required), Last Name (required), Phone Number (required, format validation), Reservation Time (datetime picker, must be future date)
    - Client-side validation: required fields, phone format, reservation time must be at least 30 minutes in future
    - On submit: POST to backend, display generated PIN prominently with instruction "Your PIN activates 15 minutes before your reservation"
    - Add copy-to-clipboard button for PIN
    - Show confirmation message with reservation details

9. **PIN Lifecycle Logic**
    - Generation: Random 6-digit number, check uniqueness
    - Activation: 15 minutes before reservation_time
    - Validation window: 15 minutes from activation (or extended if queue detected)
    - Confirmation: Mark as confirmed in DB, remove from Redis active queue
    - Expiration: Automatic after validation window ends unless extended

10. **Error Handling & Edge Cases**
    - Handle PIN not found, PIN not yet active, PIN expired scenarios with specific messages
    - Prevent duplicate phone/time combinations (optional)
    - Handle timezone considerations (store all times in UTC, convert for display)
    - API rate limiting to prevent PIN brute force attempts
    - Handle Redis unavailability gracefully (fallback to DB-only mode with degraded queue detection)

11. **Frontend Polish**
    - Responsive design for mobile and desktop
    - Real-time updates: poll `/api/reservations` every 10-30 seconds on Page 1, or use WebSockets
    - Loading states for API calls
    - Toast notifications for success/error messages
    - Date/time formatting for user-friendly display

## Verification

- Start backend: `cd backend && npm start`, verify PostgreSQL and Redis connections
- Start frontend: `cd frontend && npm start`
- Test flow: Create reservation on Page 2, note PIN and reservation time
- Verify PIN is inactive if checked immediately (more than 15 min before reservation)
- Set reservation time to ~16 minutes from now, wait 1 minute, confirm PIN should activate
- Create multiple reservations with close times, test queue detection by confirming PINs within 60 seconds
- Check database: `SELECT * FROM reservations ORDER BY created_at DESC;`
- Check Redis: `redis-cli KEYS *` to verify PIN caching

## Decisions

- **Node.js + Express**: Modern async/await patterns, excellent npm ecosystem
- **PostgreSQL + Redis**: PostgreSQL for reliable data persistence, Redis for fast PIN validation and queue state tracking with TTL
- **15-minute PIN validity**: Balances security with user convenience
- **60-second queue threshold**: If PINs submitted within 60s intervals, system detects queue and extends validity
- **Queue extension formula**: Add 2-3 minutes per person detected in queue to prevent valid PINs from expiring

## Configuration Requirements

### Required Software

- Node.js v18+
- PostgreSQL 14+
- Redis 6+

### Environment Variables

Backend .env
DATABASE_URL=postgresql://user:password@localhost:5432/police_reservations
REDIS_URL=redis://localhost:6379
PORT=3001
PIN_ACTIVATION_MINUTES=15
PIN_VALIDITY_MINUTES=15
QUEUE_THRESHOLD_SECONDS=60
QUEUE_EXTENSION_MINUTES=3

### Database Setup

```sql
CREATE DATABASE police_reservations;

CREATE TABLE reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  reservation_time TIMESTAMP NOT NULL,
  pin VARCHAR(6) UNIQUE NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  confirmed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_reservation_time ON reservations(reservation_time);
CREATE INDEX idx_pin ON reservations(pin);
CREATE INDEX idx_status ON reservations(status);
```
