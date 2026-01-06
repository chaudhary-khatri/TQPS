import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db as adminDb } from '@/lib/firebaseAdmin';
import { trackApiCost } from '@/lib/costTracker'; // ✅ Integrated Cost Tracking

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const MODEL_NAME = "gemini-2.5-flash-lite";

const model = genAI.getGenerativeModel({ 
  model: MODEL_NAME, 
  generationConfig: { 
    responseMimeType: "application/json",
    temperature: 0.7, // Slight creativity for summary, but restricted by JSON
  } 
});

const formatDate = (timestamp: any): string => {
  if (!timestamp) return "Unknown";
  if (typeof timestamp.toDate === 'function') return timestamp.toDate().toISOString();
  try {
    return new Date(timestamp).toISOString();
  } catch (e) {
    return "Unknown";
  }
};

export async function POST(req: NextRequest) {
  try {
    const { userId, forceRefresh } = await req.json();

    if (!userId) return NextResponse.json({ error: "User ID required" }, { status: 400 });

    // 1. Fetch Comprehensive User Context
    const [testSnapshot, userDoc] = await Promise.all([
        adminDb.collection('mock_tests')
            .where('userId', '==', userId)
            .where('status', '==', 'completed')
            .orderBy('completedAt', 'desc')
            .limit(15) // Increased limit for better trend analysis
            .get(),
        adminDb.collection('users').doc(userId).get()
    ]);

    if (testSnapshot.empty) return NextResponse.json({ empty: true });

    const userData = userDoc.data() || {};
    const latestTestDoc = testSnapshot.docs[0];
    const latestTestId = latestTestDoc.id;

    // 2. Cache Strategy
    const insightRef = adminDb.collection('user_insights').doc(userId);
    const insightDoc = await insightRef.get();

    if (insightDoc.exists && !forceRefresh) {
        const cachedData = insightDoc.data();
        if (cachedData?.lastProcessedTestId === latestTestId) {
            return NextResponse.json(cachedData);
        }
    }

    // 3. Prepare Rich Data for AI
    // We calculate basic stats here so the AI focuses on "Insights" not "Math"
    const history = testSnapshot.docs.map(doc => {
        const d = doc.data();
        return {
            subject: d.subject,
            score: d.percentage,
            difficulty: d.difficulty,
            date: formatDate(d.completedAt),
            // Map question metadata to see which topics the user actually saw
            topicBreakdown: d.questions?.map((q: any) => ({ 
                t: q.topic, 
                m: q.marks 
            })) || []
        };
    });

    // 4. Enhanced Analyst Prompt
    const prompt = `
      Role: Senior Academic Strategist & Performance Data Scientist.
      Student Profile: ${userData.academic?.course || 'Student'} at ${userData.academic?.university || 'University'}.
      
      TASK: Analyze the provided JSON test history. Look for hidden patterns in subject mastery, difficulty tolerance, and consistency.
      
      DATA: ${JSON.stringify(history)}
      
      GOALS:
      1. CRITICAL ANALYSIS: Don't just report scores. Identify if the user fails specifically on "Hard" tests or if their performance drops on specific dates.
      2. PREDICTIVE SCORING: Based on the trend, what is their predicted score for the next exam?
      3. RESOURCE RECOMMENDATION: Suggest what type of content they need (e.g., "Need more MCQ practice in Physics" vs "Need conceptual notes in Chemistry").
      
      JSON OUTPUT SCHEMA:
      {
        "grade": "A+ to F",
        "scoreTrend": "Improving/Declining/Volatile/Stable",
        "predictedNextScore": 85,
        "percentileStanding": "Top 5%", 
        "headline": "One short punchy sentence about their current state.",
        "summary": "Detailed 3-sentence professional academic evaluation.",
        "masteryMap": [
            { "subject": "Math", "level": "High", "focusNeeded": "None" },
            { "subject": "Physics", "level": "Low", "focusNeeded": "Formula Memorization" }
        ],
        "actionPlan": [
            { "priority": "High", "task": "Task name", "reason": "Why this matters based on data" }
        ],
        "studyPersona": "Consistent Achiever / Late Bloomer / Speed Demon / Precision Focused"
      }
    `;

    // 5. Generate & Track Cost
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // 💰 Integrated Tracking for AI Usage Costs
    if (response.usageMetadata) {
        await trackApiCost({
            userId,
            feature: 'dashboard_insights',
            model: MODEL_NAME,
            inputTokens: response.usageMetadata.promptTokenCount,
            outputTokens: response.usageMetadata.candidatesTokenCount,
        });
    }

    const aiData = JSON.parse(text.replace(/```json|```/g, '').trim());

    // 6. Save & Return
    const dbPayload = {
        ...aiData,
        lastProcessedTestId: latestTestId,
        lastUpdated: new Date(),
        academicContext: {
            course: userData.academic?.course || null,
            totalTestsAnalyzed: history.length
        }
    };

    await insightRef.set(dbPayload, { merge: true });
    return NextResponse.json(dbPayload);

  } catch (error: any) {
    console.error("AI Insight Error:", error);
    return NextResponse.json({ error: "Failed to generate insights" }, { status: 500 });
  }
}