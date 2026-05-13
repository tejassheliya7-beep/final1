# ParkFlow V2 🚗⚡

An enterprise-grade, real-time parking management system built with React, Vite, Tailwind CSS, and Supabase. Features AI-powered plate recognition using Anthropic's Claude.

## Features
- **Live Dashboard**: Monitor occupancy, revenue, and alerts in real-time.
- **AI Entry/Exit**: Upload or take photos of vehicles to auto-fill details via Vision OCR.
- **Dynamic Slot Conversion**: Automatically reallocates zones (e.g., 1 car slot -> 2 bike slots) when zones hit capacity.
- **Billing & Rates**: Granular hourly rate control with college/commercial modes.
- **Visitor Passes**: Generates printable thermal QR tickets for temporary access.
- **Alert System**: Auto-detects 24-hour overstays and low-capacity thresholds.

## Tech Stack
- Frontend: React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui
- Backend: Supabase (PostgreSQL, Realtime, Auth, Storage)
- AI Model: Anthropic Claude 3.5 Sonnet Vision

## Setup Instructions

1. **Install Dependencies:**
   ```bash
   npm install
   ```

2. **Environment Variables:**
   Create a `.env` file in the root directory:
   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   VITE_ANTHROPIC_API_KEY=your_anthropic_api_key
   ```

3. **Supabase Setup:**
   - Execute the database schema setup.
   - Enable Auth (Email/Password).
   - Create a Storage Bucket named `vehicle-photos` and set it to Public.
   - Enable Realtime on the `vehicles`, `slots`, and `alerts` tables.

4. **Run Locally:**
   ```bash
   npm run dev
   ```

## Deploy to Vercel
1. Push your repository to GitHub.
2. Import the project in the Vercel Dashboard.
3. Add the three Environment Variables defined above.
4. Deploy! The included `vercel.json` automatically handles React Router SPA fallbacks.
