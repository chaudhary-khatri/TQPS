import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db as adminDb } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';
import { trackApiCost } from '@/lib/costTracker'; // ✅ Import Cost Tracker

// Check for API Key
const apiKey = process.env.GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

const MODEL_NAME = "gemini-2.5-flash-lite";
const model = genAI ? genAI.getGenerativeModel({ 
  model: MODEL_NAME, 
  generationConfig: {
    responseMimeType: "application/json"
  }
}) : null;

// Define interfaces for type safety
interface QuestionAnalysis {
  id: string;
  explanation: string;
}

interface AIResponse {
  passPrediction: string;
  verdict: string;
  strengths: string[];
  weaknesses: string[];
  improvementPlan: string[];
  overallComment: string;
  questionAnalysis: QuestionAnalysis[];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { testId, answers, userId, title } = body;

    // 1. Validation
    if (!testId || !answers || !userId) {
      return NextResponse.json({ error: "Missing required data: testId, userId, or answers" }, { status: 400 });
    }

    if (!apiKey) {
      console.error("GEMINI_API_KEY is missing in environment variables.");
      return NextResponse.json({ error: "Server misconfiguration: AI key missing" }, { status: 500 });
    }

    // 2. Fetch Original Questions from Database (SECURE WAY)
    const testRef = adminDb.collection('mock_tests').doc(testId);
    const testDoc = await testRef.get();

    if (!testDoc.exists) {
        return NextResponse.json({ error: "Test not found in database" }, { status: 404 });
    }

    const testData = testDoc.data();
    const originalQuestions = testData?.questions || [];

    if (originalQuestions.length === 0) {
        return NextResponse.json({ error: "Test has no questions to grade" }, { status: 400 });
    }

    // 3. Deterministic Grading
    let score = 0;
    let maxMarks = 0;

    const gradedQuestions = originalQuestions.map((q: any) => {
      const qId = String(q.id);
      const userAnswer = answers[qId] || "";
      const correctAnswer = q.correctAnswer || "";
      
      const isCorrect = userAnswer === correctAnswer; 
      const marks = parseInt(q.marks || 1);
      
      maxMarks += marks;
      if (isCorrect) score += marks;

      return {
        id: qId, 
        question: q.question || "Unknown Question",
        userAnswer: userAnswer || null,
        correctAnswer: correctAnswer || null,
        isCorrect: isCorrect,
        topic: q.topic || "General",
        explanation: null // Placeholder for AI
      };
    });

    const percentage = maxMarks > 0 ? (score / maxMarks) * 100 : 0;

    // 4. AI Feedback Generation
    let aiResponse: AIResponse = {
        passPrediction: percentage >= 40 ? "Pass" : "Fail",
        verdict: percentage >= 40 ? "Good" : "Needs Improvement",
        strengths: [],
        weaknesses: [],
        improvementPlan: ["Review the topics where you lost marks."],
        overallComment: "Test completed.",
        questionAnalysis: []
    };

    try {
        const prompt = `
          You are an expert tutor. Analyze this test.
          STATS: Score: ${score}/${maxMarks}, ${percentage.toFixed(1)}%
          DATA: ${JSON.stringify(gradedQuestions.map((q: any) => ({
              id: q.id, question: q.question, user: q.userAnswer, correct: q.correctAnswer, result: q.isCorrect
          })))}
          
          Return JSON:
          {
            "passPrediction": "Pass" or "Fail",
            "verdict": "One word summary",
            "strengths": ["Topic 1", "Topic 2"],
            "weaknesses": ["Topic 1", "Topic 2"],
            "improvementPlan": ["Tip 1", "Tip 2"],
            "overallComment": "Short summary",
            "questionAnalysis": [
                { "id": "QuestionID", "explanation": "Why correct/incorrect?" }
            ]
          }
        `;

        if (model) {
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            
            // ✅ NEW: Capture Usage Stats
            const usage = response.usageMetadata;

            // ✅ NEW: Track API Cost
            // We do NOT deduct user credits here because they already paid/used quota to GENERATE the test.
            // This tracking is purely for Admin Dashboard analytics.
            if (userId && usage) {
                await trackApiCost({
                    userId: userId,
                    feature: 'mock_test_eval',
                    model: MODEL_NAME,
                    inputTokens: usage.promptTokenCount,
                    outputTokens: usage.candidatesTokenCount,
                    estReads: 1,  // Reading the test doc
                    estWrites: 2, // Updating test doc + Updating user profile
                    metadata: { 
                        testId, 
                        score, 
                        percentage,
                        subject: title || testData?.subject 
                    }
                });
            }

            const jsonStr = text.replace(/```json|```/g, '').trim();
            aiResponse = JSON.parse(jsonStr);
        }
    } catch (aiError) {
        console.error("AI Generation Failed (Falling back to basic grading):", aiError);
    }

    // 5. Merge AI Explanations
    const finalDetailedAnalysis = gradedQuestions.map((q: any) => {
        const aiAnalysis = aiResponse.questionAnalysis?.find((a) => String(a.id) === String(q.id));

        return {
            ...q,
            explanation: aiAnalysis?.explanation || "No explanation available."
        };
    });

    // 6. Save to Database
    const updateData = JSON.parse(JSON.stringify({
      status: 'completed',
      completedAt: new Date().toISOString(),
      score,
      maxMarks,
      total: maxMarks,
      percentage,
      userAnswers: answers,
      subject: title || testData?.subject || "General Test",
      
      passPrediction: aiResponse.passPrediction,
      verdict: aiResponse.verdict,
      strengths: aiResponse.strengths || [],
      weaknesses: aiResponse.weaknesses || [],
      improvementPlan: aiResponse.improvementPlan || [],
      overallComment: aiResponse.overallComment,
      
      detailedAnalysis: finalDetailedAnalysis 
    }));

    await testRef.update(updateData);

    // 7. Update User Profile
    const userRef = adminDb.collection('users').doc(userId);
    await userRef.update({
      testsAttempted: FieldValue.increment(1),
      totalScore: FieldValue.increment(score),
      lastActive: new Date()
    });

    return NextResponse.json({ 
      success: true, 
      testId,
      ...updateData 
    });

  } catch (error: any) {
    console.error("Evaluation API Error:", error);
    return NextResponse.json(
        { error: "Internal Server Error", details: error.message }, 
        { status: 500 }
    );
  }
}