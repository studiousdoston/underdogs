# Underdogs Backend

Backend API for **Underdogs**, an athletic/workout apparel and accessories e-commerce store.

## Stack

- Node.js + Express
- TypeScript
- MongoDB Atlas + Mongoose
- Session-based auth (`express-session` + `connect-mongodb-session`)
- EJS (admin panel views)

## Getting Started

1. Clone the repo and install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file in the project root:
   ```
   PORT=3030
   MONGO_URL=<your MongoDB Atlas connection string>
   SESSION_SECRET=<your session secret>
   ```

3. Run the dev server:
   ```bash
   npm run start:dev
   ```

   Server runs on `http://localhost:3030`.
   Admin panel: `http://localhost:3030/admin`

## Project Structure

```
src/
├── config/       # DB connection, env config
├── controllers/  # Route handlers
├── libs/         # Types, utils, shared config
├── models/       # Mongoose schemas
├── public/       # Static assets (admin panel)
├── routes/       # Express route definitions
├── schema/       # (ER-derived schema references)
├── views/        # EJS templates (admin panel)
├── app.ts        # Express app config
└── server.ts     # Entry point, DB connection, server start
```

## Status

🚧 In active development — core setup complete, models and routes in progress.