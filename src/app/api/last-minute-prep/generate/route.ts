import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db as adminDb } from '@/lib/firebaseAdmin';
import { checkUsageLimit, deductCreditIfUsed } from '@/lib/usageUtils';
import { trackApiCost } from '@/lib/costTracker';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const MODEL_NAME = "gemini-2.5-flash-lite";

const model = genAI.getGenerativeModel({
  model: MODEL_NAME,
  generationConfig: {
    responseMimeType: "application/json",
    temperature: 0.4,
  }
});

export async function POST(req: NextRequest) {
  try {
    const { university, college, course, subject, semester, timeAvailable, userId } = await req.json();

    if (!university || !subject || !userId || !timeAvailable) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // --- 1. STRICT CACHE CHECK ---
    const normalizedUni = university.trim().toLowerCase();
    const normalizedSub = subject.trim().toLowerCase();
    const normalizedSem = semester.toString();
    const normalizedCourse = course ? course.trim().toLowerCase() : 'general';

    const roadmapsRef = adminDb.collection('preparation_roadmaps');
    
    // ✅ FIX: Added 'meta.timeAvailable' to the query. 
    // If the time constraint is different, it will result in a CACHE MISS.
    const snapshot = await roadmapsRef
      .where('meta.university', '==', normalizedUni)
      .where('meta.subject', '==', normalizedSub)
      .where('meta.semester', '==', normalizedSem)
      .where('meta.course', '==', normalizedCourse)
      .where('meta.timeAvailable', '==', timeAvailable) // Exact time match
      .limit(1)
      .get();

    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      const data = doc.data();
      const generatedAt = new Date(data.meta.generatedAt);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // Only return cache if it's recent AND the time constraint matches
      if (generatedAt > thirtyDaysAgo) {
        console.log(`CACHE HIT for ${subject} with ${timeAvailable} limit.`);
        return NextResponse.json({
          success: true,
          id: doc.id,
          isCached: true
        });
      }
    }

    // --- 2. CREDIT CHECK (Triggered on Cache Miss) ---
    const usageCheck = await checkUsageLimit(userId, 'exam_prep');

    if (!usageCheck.allowed) {
      return NextResponse.json(
        { 
          error: usageCheck.error, 
          isLimitReached: true, 
          requiredAction: 'upgrade_or_refer' 
        }, 
        { status: 429 }
      );
    }

    // --- 3. AI GENERATION ---
    console.log(`GENERATING NEW ROADMAP: ${subject} for ${timeAvailable}`);

    const prompt = `
      You are a Senior Academic Strategist at ${university}. 
      Task: Create a "Last Minute Preparation Roadmap" for ${subject} (${course}, Sem ${semester}).
      Student Time Constraints: ${timeAvailable.replace('_', ' ')}.

      CRITICAL REQUIREMENTS:
      1. PARETO ANALYSIS: Focus on the 20% of topics that historically cover 80% of marks in ${university} exams.
      2. ADAPTIVE CONTENT: Since the student only has "${timeAvailable.replace('_', ' ')}", be extremely realistic. If time is short, prioritize "Must-Pass" topics over "High-Scoring" ones.
      3. PYQ INSIGHTS: Describe exactly how each topic typically appears in papers.
      
      JSON OUTPUT SCHEMA:
      {
        "strategy": "Brutally honest 2-sentence plan for passing given the ${timeAvailable} limit.",
        "readinessScore": "Estimated readiness if they follow this plan (0-100).",
        "topics": [
          {
            "title": "Topic Name",
            "priority": "CRITICAL",
            "examPattern": "How this appears in papers",
            "keyFocusPoints": ["Point 1", "Point 2"],
            "search_query": "Optimized YouTube search query for tutorials",
            "estimatedTime": "e.g., 60 mins",
            "isMustDo": true
          }
        ],
        "bonusTips": ["Mark-saving tip 1", "Mark-saving tip 2"]
      }
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const responseText = response.text();

    // 💰 TRACK COST
    if (response.usageMetadata) {
      await trackApiCost({
        userId,
        feature: 'exam_rescue_generate',
        model: MODEL_NAME,
        inputTokens: response.usageMetadata.promptTokenCount,
        outputTokens: response.usageMetadata.candidatesTokenCount,
      });
    }

    let aiContent;
    try {
      aiContent = JSON.parse(responseText.replace(/```json|```/g, '').trim());
    } catch (e) {
      throw new Error("Failed to parse AI response");
    }

    if (aiContent.topics) {
      aiContent.topics = aiContent.topics.map((t: any, i: number) => ({
        ...t,
        id: `topic_${Date.now()}_${i}`,
        completed: false
      }));
    }

    // --- 4. SAVE TO FIRESTORE ---
    const roadmapPayload = {
      userId,
      meta: {
        university: normalizedUni,
        college: college || '',
        course: normalizedCourse,
        subject: normalizedSub,
        semester: normalizedSem,
        timeAvailable, // Saved for future cache matching
        generatedAt: new Date().toISOString(),
        isPremium: true
      },
      content: aiContent
    };

    const docRef = await roadmapsRef.add(roadmapPayload);

    // --- 5. DEDUCT CREDIT ---
    await deductCreditIfUsed(userId, usageCheck);

    return NextResponse.json({
      success: true,
      id: docRef.id,
      isCached: false
    });

  } catch (error: any) {
    console.error("Roadmap Generation Error:", error);
    return NextResponse.json(
      { error: "Failed to generate roadmap", details: error.message },
      { status: 500 }
    );
  }
}