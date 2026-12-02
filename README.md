# ChatSphere

Full-stack real-time messaging application built with **Next.js App Router (TypeScript)**, **Tailwind CSS**, **Zustand**, **Express**, **MongoDB/Mongoose**, **Redis**, and **Socket.IO**.

## Features
- Session-based authentication (`express-session` + `connect-redis` + HTTP-only cookies)
- Real-time direct & group messaging with Socket.IO
- Multi-tab online/offline presence & typing indicators
- Delivery & read receipts (`✓` / `✓✓`)
- Paginated message history & message deletion
- Image & PDF attachments + profile/avatar management

## Local Development
```bash
npm run dev
```
Starts both the backend (`http://localhost:5001`) and frontend (`http://localhost:3000`).
