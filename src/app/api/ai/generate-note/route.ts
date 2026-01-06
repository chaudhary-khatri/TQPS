import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db as adminDb } from '@/lib/firebaseAdmin'; 
import { checkUsageLimit, deductCreditIfUsed } from '@/lib/usageUtils';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Use 1.5-flash for speed and stability
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.5-flash-lite", 
  generationConfig: {
    responseMimeType: "application/json"
  }
});

export async function POST(req: NextRequest) {
  try {
    const { subject, topic, userId, forceRegenerate } = await req.json();

    if (!userId || !subject || !topic) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // --- 1. DEDUPLICATION CHECK ---
    // If we are NOT forcing a new generation, check if this exact note already exists.
    // This saves your API costs and User credits.
    if (!forceRegenerate) {
        const notesRef = adminDb.collection('ai_notes');
        const q = notesRef
            .where('userId', '==', userId)
            // Normalize topic to lowercase for better matching
            .where('topic_normalized', '==', topic.toLowerCase().trim())
            .where('subject', '==', subject)
            .limit(1);
            
        const snapshot = await q.get();
        if (!snapshot.empty) {
            // Return the EXISTING note ID
            return NextResponse.json({ 
                noteId: snapshot.docs[0].id, 
                message: "Note already exists" 
            });
        }
    }

    // --- 2. CREDIT & PLAN CHECK ---
    // Ensure you use 'ai_note' here, NOT 'mock_test'
    const usageCheck = await checkUsageLimit(userId, 'ai_note');
    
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

    // --- 3. PROMPT FOR STUDY NOTES ---
    const prompt = `
      You are an expert academic tutor. Create a comprehensive, structured study note.
      
      SUBJECT: ${subject}
      TOPIC: ${topic}
      
      REQUIREMENTS:
      1. Structure the content with clear headings (##), bullet points, and key concepts.
      2. Include a "Summary" section at the start.
      3. Use an appropriate Emoji for the note.
      4. Focus on exam-relevant details, formulas (if any), and definitions.
      5. The "content" field must be valid Markdown string.
      
      OUTPUT JSON SCHEMA:
      {
        "title": "Clear Title of the Note",
        "emoji": "📚",
        "summary": "2-3 sentence overview...",
        "content": "# Main Heading\\n\\n## Subheading\\nContent...",
        "tags": ["tag1", "tag2"]
      }
    `;

    // --- 4. GENERATE CONTENT ---
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    let generatedNote;

    try {
        generatedNote = JSON.parse(responseText);
    } catch (e) {
        // Fallback: sometimes AI wraps JSON in markdown code blocks
        const cleanText = responseText.replace(/```json|```/g, '').trim();
        generatedNote = JSON.parse(cleanText);
    }

    // --- 5. SAVE TO FIRESTORE ---
    const noteRef = await adminDb.collection('ai_notes').add({
      userId,
      subject,
      topic,
      topic_normalized: topic.toLowerCase().trim(), // Helper for search
      title: generatedNote.title,
      emoji: generatedNote.emoji,
      summary: generatedNote.summary,
      content: generatedNote.content,
      tags: generatedNote.tags || [],
      createdAt: new Date(),
      views: 0,
      ratingSum: 0,
      ratingCount: 0,
      accessMethod: usageCheck.reason // Track if they used Free Quota or Credit
    });

    // --- 6. DEDUCT CREDIT ---
    await deductCreditIfUsed(userId, usageCheck);

    // --- 7. RETURN RESPONSE ---
    return NextResponse.json({ 
      noteId: noteRef.id, // This matches what your frontend expects
      ...generatedNote 
    });

  } catch (error: any) {
    console.error("Note Generation Error:", error);
    return NextResponse.json(
      { error: "Failed to generate note", details: error.message }, 
      { status: 500 }
    );
  }
}