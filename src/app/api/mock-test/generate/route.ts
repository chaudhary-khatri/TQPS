// src/app/api/mock-test/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db as adminDb } from '@/lib/firebaseAdmin'; 
// 1. IMPORT CENTRALIZED USAGE UTILS
import { checkUsageLimit, deductCreditIfUsed } from '@/lib/usageUtils';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// 2. CONFIGURE MODEL (Gemini 2.5 Flash)
// We use 2.5 Flash as it is the stable, high-performance standard as of Jan 2026.
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.5-flash-lite", 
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
    // This single line handles Paid Plans, Free Quotas, and Earned Credits logic.
    const usageCheck = await checkUsageLimit(userId, 'mock_test');
    
    if (!usageCheck.allowed) {
      // Return 429 (Too Many Requests) if blocked
      return NextResponse.json(
        { 
          error: usageCheck.error, 
          isLimitReached: true, // Frontend trigger for "Upgrade/Refer" modal
          requiredAction: 'upgrade_or_refer'
        }, 
        { status: 429 }
      );
    }
    // ------------------------------------

    // 4. Fetch User Profile for Personalization
    const userDoc = await adminDb.collection('users').doc(userId).get();
    const userData = userDoc.data() || {};
    
    // Extract academic details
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
    const responseText = result.response.text();
    let generatedTest;

    try {
        generatedTest = JSON.parse(responseText);
    } catch (e) {
        // Fallback for markdown-wrapped JSON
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
      // TRACKING: Save how they accessed this (e.g., 'free_quota', 'credit', 'plan')
      accessMethod: usageCheck.reason 
    });

    // --- 8. POST-GENERATION CREDIT DEDUCTION ---
    // If the user used a 'credit' (referral bonus), we deduct it now.
    // If they are on a 'plan' or 'free_quota', this function does nothing.
    await deductCreditIfUsed(userId, usageCheck);
    // -------------------------------------------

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