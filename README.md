# EduManage — School Management System (Next.js)

A full-stack Next.js 15 App Router web application built with the CampusGrid UI system for managing academic operations, fees, payroll, exams, mock tests, event participation, and live school bus tracking.

## Tech Stack

- **Framework:** Next.js `^15.5.0` (App Router, Turbopack dev) + React `^19.2.0`
- **Styling & Animation:** Tailwind CSS `^4.1.18`, Lucide React, React Icons, Framer Motion
- **Data & Offline Sync:** Axios + Dexie (IndexedDB offline response caching & request queue)
- **Charts & Maps:** Recharts, Leaflet (Street Map & Satellite View with coordinate picker)
- **Backend / Services:** MongoDB (Mongoose), JWT auth (`jsonwebtoken` + `bcryptjs`), Cloudinary, Razorpay, QRCode, Web Push

## Key Portals & Features

- **Public Portal:** Home prospectus, school calendar, notices, gallery, wall of fame, achievements, event & quiz participation forms (`/participate/[id]`).
- **Admin Portal (`/admin`):** Dashboard analytics, student admission & directory, teacher management, class & syllabus overview, attendance, salary ledgers & payment slips, participation forms builder (`/admin/participation-forms`), notices, inbox.
- **Teacher Portal (`/teacher`):** Dashboard, assigned classes, attendance marking, exam marks entry (with read-only lock toggle and student search), homework, mock tests, leave requests, salary receipts, schedule, syllabus.
- **Student Portal (`/student`):** Dashboard, attendance, fee ledger & payment receipts, exam schedule & report cards, mock tests, homework, syllabus, participation forms, real-time bus tracker (`/student/bus-track`), transport requests.
- **Admission & School Cells:** Admission Cell fee management & registration (`/admission`), Exam Cell (`/cell/exam`), Management Cell fleet & bus routes (`/cell/management`), Discipline Cell (`/cell/discipline`), Sports Cell (`/cell/sports`).
- **Transport & Maps (`/driver` & Bus Routes Manager):** Live driver telemetry, Street/Satellite Leaflet map picker with direct `Latitude, Longitude` coordinate entry, automated transport fee syncing per bus stop.

## Project Structure

```text
client-next/
├── public/                 # Static assets & web push service worker
└── src/
    ├── app/                # Next.js App Router pages, layouts, loading skeletons & API proxy route
    ├── components/         # Shared UI (Navbar, PortalShell, MapPickerModal, Pagination, SplashScreen, Modals)
    ├── lib/                # Axios client, IndexedDB offline store, JWT/session helpers
    └── views/              # Role-based portal views (Admin, Teacher, Student, AdmissionCell, Cell, Driver)
```

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Create `.env.local` inside `client-next/` with your service credentials (never commit `.env.local`):
   ```env
   NEXT_PUBLIC_API_URL=/api
   # Plus backend / database / storage / payment / push keys as configured by your API layer
   ```

3. **Run in development:**
   ```bash
   npm run dev
   ```

4. **Build and lint:**
   ```bash
   npm run lint
   npm run build
   npm run start
   ```

## License

This project is licensed under the [MIT License](LICENSE).
