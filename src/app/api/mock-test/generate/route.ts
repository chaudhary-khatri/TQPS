import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db as adminDb } from '@/lib/firebaseAdmin'; 
import { checkUsageLimit, deductCreditIfUsed } from '@/lib/usageUtils';
import { trackApiCost } from '@/lib/costTracker'; // ✅ Import Cost Tracker

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Use 2.5-flash-lite for speed and cost-efficiency
const MODEL_NAME = "gemini-2.5-flash-lite";
const model = genAI.getGenerativeModel({ 
  model: MODEL_NAME, 
  generationConfig: {
    responseMimeType: "application/json"
  }
});

export async function POST(req: NextRequest) {
  try {
    const { subject, topic, difficulty, questionsCount, duration, userId } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    // --- 3. PROFESSIONAL USAGE CHECK ---
    const usageCheck = await checkUsageLimit(userId, 'mock_test');
    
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

    // 4. Fetch User Profile for Personalization
    const userDoc = await adminDb.collection('users').doc(userId).get();
    const userData = userDoc.data() || {};
    
    const academic = userData.academic || {};
    const university = academic.university || userData.university || "Standard University";
    const course = academic.course || userData.course || "General Studies";
    const year = academic.year || userData.year || "Student";
    
    // 5. Enhanced Personalized Prompt
    const prompt = `
      You are an expert professor at ${university} teaching ${course}.
      
      Create a strictly defined Multiple Choice Question (MCQ) mock test for a ${year} student.
      
      CONTEXT:
      Subject: "${subject}"
      Specific Topic: "${topic || "Comprehensive Coverage of " + subject}"
      Difficulty: ${difficulty}
      Count: ${questionsCount || 10} questions.
      
      REQUIREMENTS:
      1. Every question must be Multiple Choice. Do NOT create open-ended questions.
      2. Provide exactly 4 plausible options for every question.
      3. The "correctAnswer" must match exactly one of the strings provided in the "options" array.
      4. Mimic the difficulty and terminology used in ${university} exams for ${course}.
      
      OUTPUT SCHEMA (JSON Only):
      {
        "examTitle": "Creative Title based on Subject/Topic",
        "universityContext": "${university}",
        "questions": [
          {
            "id": 1,
            "question": "Question text?",
            "options": ["A", "B", "C", "D"],
            "correctAnswer": "B",
            "topic": "Sub-topic name",
            "marks": 1
          }
        ]
      }
    `;

    // 6. Generate Content
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const responseText = response.text();
    
    // ✅ Capture Token Usage
    const usage = response.usageMetadata;

    let generatedTest;
    try {
        generatedTest = JSON.parse(responseText);
    } catch (e) {
        const cleanText = responseText.replace(/```json|```/g, '').trim();
        generatedTest = JSON.parse(cleanText);
    }

    // 7. Save to Firestore
    const testRef = await adminDb.collection('mock_tests').add({
      userId,
      subject,
      topic: topic || null,
      university,
      course,
      difficulty,
      questions: generatedTest.questions,
      createdAt: new Date(),
      status: 'pending', 
      score: null,
      feedback: null,
      duration: duration || (questionsCount * 1.5),
      accessMethod: usageCheck.reason 
    });

    // --- 8. TRACK API COST (NEW) ---
    if (userId && usage) {
        await trackApiCost({
            userId: userId,
            feature: 'mock_test_gen',
            model: MODEL_NAME,
            inputTokens: usage.promptTokenCount,
            outputTokens: usage.candidatesTokenCount,
            estReads: 1,  // Reading user profile
            estWrites: 1, // Saving the test
            metadata: { 
                subject, 
                topic, 
                difficulty,
                testId: testRef.id,
                accessMethod: usageCheck.reason 
            }
        });
    }

    // --- 9. POST-GENERATION CREDIT DEDUCTION ---
    await deductCreditIfUsed(userId, usageCheck);

    return NextResponse.json({ 
      testId: testRef.id,
      ...generatedTest 
    });

  } catch (error: any) {
    console.error("Generate Error:", error);
    return NextResponse.json(
      { error: "Failed to generate test", details: error.message }, 
      { status: 500 }
    );
  }
}