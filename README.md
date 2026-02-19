# Police Reservation System

A queue-aware reservation system with PIN-based confirmation for police station visits. The system automatically detects queuing patterns and extends PIN validity to accommodate real-world scenarios where multiple people arrive simultaneously.

## Quick Start

```bash
# 1. Start PostgreSQL & Redis
docker-compose up -d

# 2. Backend setup
cd backend
pnpm install
# Create backend/.env (see Configuration section below)

# 3. Initialize database
pnpm db:init

# 4. Start backend
pnpm dev          # Runs on http://localhost:3001

# 5. Frontend (in new terminal)
cd frontend
pnpm install
# Create frontend/.env (see Configuration section below)
pnpm dev          # Runs on http://localhost:5173
```

## Configuration

**Backend `.env`:**

```env
DATABASE_URL=postgresql://postgres:postgres123@localhost:5432/police_reservations
REDIS_URL=redis://localhost:6379
PORT=3001
PIN_ACTIVATION_MINUTES=15
PIN_VALIDITY_MINUTES=15
QUEUE_THRESHOLD_SECONDS=180
QUEUE_EXTENSION_MINUTES=3
NODE_ENV=development
```

**Frontend `.env`:**

```env
VITE_API_BASE_URL=http://localhost:3001/api/v1/reservations
```

## Development Setup

**Prerequisites:**

- Node.js 18+
- pnpm (recommended) or npm
- Docker & Docker Compose

**Recommended VSCode Extensions:**

- ESLint
- Prettier - Code formatter
- Pretty TypeScript Errors
- Tailwind CSS IntelliSense

**Start Services:**

```bash
docker-compose up -d  # Start PostgreSQL & Redis
```

**Backend Development:**

```bash
cd backend
pnpm install
pnpm db:init  # First time only
pnpm dev      # Runs on http://localhost:3001
```

**Frontend Development:**

```bash
cd frontend
pnpm install
pnpm dev  # Runs on http://localhost:5173
```

## Tech Stack & Features

**Backend:** Node.js + Express + TypeScript | PostgreSQL | Redis | Jest

**Frontend:** React 18 + Vite + TypeScript | TanStack Query | shadcn/ui + Tailwind CSS

**Features:**

- **Smart Queue Detection**: Automatically extends PIN validity when detecting queue patterns
- **Dynamic PIN Lifecycle**: 6-character PINs activate 15 min before appointment
- **Real-time Updates**: Auto-polling every 30 seconds via TanStack Query
- **Data Privacy**: Names and phone numbers masked in public list
- **Rate Limiting**: Redis-based protection against PIN brute-force attempts
- **Responsive Design**: Mobile-friendly interface that adapts to all screen sizes
- **Success Screen**: PIN display with one-click copy-to-clipboard functionality
- **Clean UI**: Modern interface built with shadcn/ui components and Tailwind CSS

**PIN Timeline Example (11:00 AM appointment):**

- 10:45 AM → PIN activates (15 min before)
- 11:00 AM → PIN expires (at appointment time)
- **With 3-person queue** → Extended to 11:03 AM

**Useful Scripts:**

```bash
# Backend
pnpm test             # Run all tests (20/20 passing)
pnpm test:watch       # Run tests in watch mode
pnpm test:coverage    # Run tests with coverage report
pnpm build            # Build for production

# Docker
docker-compose down        # Stop containers
docker-compose down -v     # Stop and remove data volumes
```

## Queue Detection Algorithm

The system intelligently extends PIN validity when detecting queue patterns at the police station:

**Detection Logic:**

- Tracks all PIN confirmations with Redis-backed timestamps
- Analyzes the time interval between consecutive confirmations
- If confirmations occur within **3 minutes** of each other, the system identifies a queue pattern
- Applies to situations where multiple people arrive and confirm PINs in sequence

**Extension Calculation:**

- For each person detected in the queue, the system adds **3 minutes** to the next person's PIN validity
- Example: If 3 people confirm PINs within 180-second intervals, the 4th person gets a 9-minute extension (3 × 3 minutes)
- Extensions are applied automatically and transparently to prevent valid PINs from expiring while users wait in line
- This accommodates real-world scenarios where the PIN entry machine isn't at the entrance

## Testing

```bash
cd backend
pnpm test  # 20/20 tests passing
```

- **Unit Tests**: PinService (PIN lifecycle), QueueService (extension logic)
- **Integration Tests**: API endpoints, queue detection scenarios

## API Endpoints

### Create Reservation

```http
POST /api/v1/reservations
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "555-1234",
  "reservationTime": "2026-02-18T23:00:00Z"
}
```

### List Reservations

```http
GET /api/v1/reservations
```

Returns masked data (names: "J. Doe", phones: "\*\*\*\*1234")

### Confirm PIN

```http
POST /api/v1/reservations/confirm
Content-Type: application/json

{
  "pin": "ABC123"
}
```
