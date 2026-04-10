import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { gemini } from '@/lib/gemini';

// Fetch real hospitals using Overpass API (OpenStreetMap) within 10km radius
async function fetchRealHospitals(latitude: number, longitude: number) {
  const radius = 10000;
  // Standard emergency POI tags: hospital, clinic
  const query = `[out:json][timeout:15];(nwr["amenity"="hospital"](around:${radius},${latitude},${longitude});nwr["healthcare"="hospital"](around:${radius},${latitude},${longitude});nwr["amenity"="clinic"](around:${radius},${latitude},${longitude}););out center;`;
  const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;
  
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    return data.elements
      .filter((el: any) => (el.lat ?? el.center?.lat) && (el.lon ?? el.center?.lon))
      .map((el: any) => ({
        id: el.id,
        name: el.tags?.name || 'Unnamed Facility',
        latitude: el.lat ?? el.center?.lat,
        longitude: el.lon ?? el.center?.lon,
        type: 'hospital'
      }))
      .slice(0, 8);
  } catch (err) {
    console.error('Overpass hospital lookup failed:', err);
    return [];
  }
}

// Build Gemini prompt with all emergency context
async function generateAIDispatch(
  victim: any,
  latitude: number,
  longitude: number,
  hospitals: any[],
  ambulance: any
) {
  const hospitalList = hospitals.length > 0
    ? hospitals.map(h => `- ${h.name} (${h.latitude.toFixed(4)}, ${h.longitude.toFixed(4)})`).join('\n')
    : '- No real hospitals found in radius, using mock database';

  const prompt = `
You are an AI emergency dispatch coordinator. An SOS has just been triggered.

## Victim Information
- Name: ${victim.name}
- Blood Type: ${victim.bloodType || 'Unknown'}
- Known Allergies: ${victim.allergies || 'None'}
- Primary Physician: ${victim.primaryPhysician || 'None on file'}
- Emergency Contact (ICE): ${victim.emergencyContact || 'None on file'}

## Location
- GPS Coordinates: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}
- Location Context: Near Tatanagar / Jamshedpur, Jharkhand, India

## Dispatched Ambulance
${ambulance ? `- ${ambulance.name} (${ambulance.type})` : '- No ambulance available in database'}

## Nearby Healthcare Facilities Found (within 10km)
${hospitalList}

---

Please provide a structured emergency response in this exact JSON format:
{
  "severity": "CRITICAL | HIGH | MODERATE",
  "recommendedHospital": "Name of best hospital from the list above",
  "paramedicBriefing": "2-3 sentence briefing for the ambulance crew",
  "patientAlert": "One sentence status update shown to the victim",
  "iceSmsMessage": "SMS message to send to emergency contact: max 160 chars",
  "estimatedResponseMinutes": 5
}

Respond ONLY with the JSON object. No markdown, no extra text.
`;

  const result = await gemini.generateContent(prompt);
  const text = result.response.text().trim();
  // Strip markdown code fences if present
  const cleaned = text.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim();
  return JSON.parse(cleaned);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { latitude, longitude, accuracy } = body;

    if (!latitude || !longitude) {
      return NextResponse.json({ error: 'Location required' }, { status: 400 });
    }

    // Fetch victim profile
    const user = await prisma.user.findFirst();
    if (!user) {
      return NextResponse.json({ error: 'No user configured' }, { status: 400 });
    }

    // Find nearest ambulance
    const responders = await prisma.responder.findMany({
      where: { status: 'Available', type: 'Ambulance' }
    });
    let nearest: any = null;
    let minDistance = Infinity;
    responders.forEach(r => {
      const dist = Math.sqrt(
        Math.pow(r.latitude - latitude, 2) + Math.pow(r.longitude - longitude, 2)
      );
      if (dist < minDistance) { minDistance = dist; nearest = r; }
    });

    // Fetch real hospitals from Overpass
    let notifiedHospitals: any[] = [];
    try {
      notifiedHospitals = await fetchRealHospitals(latitude, longitude);
    } catch {
      const dbHospitals = await prisma.responder.findMany({ where: { type: 'Hospital' } });
      notifiedHospitals = dbHospitals.map(h => ({
        id: h.id, name: h.name,
        latitude: h.latitude, longitude: h.longitude,
      }));
    }

    // Generate AI dispatch analysis
    let aiDispatch: any = null;
    try {
      aiDispatch = await generateAIDispatch(user, latitude, longitude, notifiedHospitals, nearest);
    } catch (err) {
      console.error('Gemini dispatch failed:', err);
      aiDispatch = {
        severity: 'HIGH',
        recommendedHospital: notifiedHospitals[0]?.name || 'Nearest facility',
        paramedicBriefing: `Patient ${user.name} (Blood: ${user.bloodType}, Allergies: ${user.allergies}). Proceed to victim GPS coordinates immediately.`,
        patientAlert: 'Emergency services have been notified. Help is on the way.',
        iceSmsMessage: `EMERGENCY: ${user.name} has triggered an SOS at ${latitude.toFixed(4)},${longitude.toFixed(4)}. Please call them immediately.`,
        estimatedResponseMinutes: 6
      };
    }

    // Create incident
    const incident = await prisma.incident.create({
      data: {
        victimId: user.id,
        latitude,
        longitude,
        accuracy: accuracy || null,
        status: nearest ? 'Dispatched' : 'Pending',
        responderId: nearest?.id || null,
        aiMetadata: JSON.stringify(aiDispatch)
      },
      include: { victim: true, responder: true }
    });

    return NextResponse.json({
      incident,
      notifiedHospitals,
      aiDispatch,
      message: `SOS broadcast to ${notifiedHospitals.length} facilities. AI dispatch active.`
    });

  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
