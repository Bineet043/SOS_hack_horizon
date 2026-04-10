# RapidResponse (JAN-AIKYA)
**India's real-time emergency response platform.** 

RapidResponse is a high-performance, low-latency SOS ecosystem designed for life-critical situations. With a "one-tap" trigger, the platform:
- **Broadcasts SOS**: Shares live high-accuracy GPS coordinates with the 8 nearest hospitals and clinics.
- **AI-Powered Dispatch**: Uses Gemini AI to analyze victim medical profiles (blood type, allergies) and provides instant briefings to paramedics.
- **Continuous Tracking**: Streams live location updates every 5 seconds to ensure responders find the victim even if they are in motion.
- **Automated Alerts**: Generates and sends emergency SMS content for ICE (In Case of Emergency) contacts.

## Tech Stack
- **Frontend**: Next.js, Tailwind CSS, Lucide React
- **Mapping**: Leaflet / OpenStreetMap (with Google Maps readiness)
- **Backend**: Next.js API Routes, Prisma (SQLite)
- **AI**: Google Gemini 1.5 Flash

## Getting Started

First, set up your environment variables in `.env.local`:
```env
GEMINI_API_KEY=your_key_here
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_key_here
```

Then, run the development server:
```bash
npm install
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.
