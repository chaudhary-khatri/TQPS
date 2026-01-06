import { NextRequest, NextResponse } from 'next/server';
import { db as adminDb } from '@/lib/firebaseAdmin';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const testId = searchParams.get('testId');

  if (!testId) {
    return NextResponse.json({ error: 'Test ID required' }, { status: 400 });
  }

  try {
    // Fetch directly from the single collection
    const doc = await adminDb.collection('mock_tests').doc(testId).get();
    
    if (!doc.exists) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    const data = doc.data();

    // Return all data (metadata + results)
    return NextResponse.json({
      id: doc.id,
      ...data
    });

  } catch (error) {
    console.error("Result Fetch Error:", error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}