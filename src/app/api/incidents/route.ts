import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET() {
  try {
    const incidents = await prisma.incident.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        victim: true,
        responder: true
      }
    });
    return NextResponse.json(incidents);
  } catch (err: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { id, status, responderId, latitude, longitude, accuracy } = body;

    const data: any = {};
    if (status) data.status = status;
    if (responderId !== undefined) data.responderId = responderId;
    if (latitude) data.latitude = latitude;
    if (longitude) data.longitude = longitude;
    if (accuracy !== undefined) data.accuracy = accuracy;

    const incident = await prisma.incident.update({
      where: { id },
      data,
      include: { victim: true, responder: true }
    });

    return NextResponse.json(incident);
  } catch (err: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
