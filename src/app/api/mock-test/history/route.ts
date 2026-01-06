import { NextRequest, NextResponse } from 'next/server';
import { db as adminDb } from '@/lib/firebaseAdmin';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 });
  }

  try {
    // 1. Query 'mock_tests' collection
    // 2. Filter by userId and status 'completed'
    // 3. Sort by 'completedAt' (This field is guaranteed by your eval code)
    const snapshot = await adminDb
      .collection('mock_tests')
      .where('userId', '==', userId)
      .where('status', '==', 'completed') // Only show finished tests
      .orderBy('completedAt', 'desc')     // Sort by completion time
      .get();

    if (snapshot.empty) {
      return NextResponse.json([]); // Return empty array if no docs found
    }

    const tests = snapshot.docs.map(doc => {
      const data = doc.data();
      
      // Helper to handle Firestore Timestamps safely
      const getDate = (timestamp: any) => {
        if (!timestamp) return 'N/A';
        // Handle both Firestore Timestamp (toDate) and standard Date objects
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      };

      return {
        id: doc.id,
        subject: data.subject || 'Untitled Test',
        university: data.university || 'General',
        createdAt: getDate(data.completedAt), // Use completedAt for display
        status: data.status || 'pending',
        score: typeof data.score === 'number' ? data.score : 0,
        totalQuestions: data.questions?.length || 0,
        percentage: typeof data.percentage === 'number' ? data.percentage : 0,
        passPrediction: data.passPrediction || 'N/A'
      };
    });

    return NextResponse.json(tests);

  } catch (error: any) {
    console.error("History Fetch Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}