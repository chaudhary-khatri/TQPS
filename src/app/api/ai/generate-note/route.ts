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
    const { subject, topic, userId, forceRegenerate } = await req.json();

    if (!userId || !subject || !topic) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // --- 1. DEDUPLICATION CHECK ---
    if (!forceRegenerate) {
        const notesRef = adminDb.collection('ai_notes');
        const q = notesRef
            .where('userId', '==', userId)
            .where('topic_normalized', '==', topic.toLowerCase().trim())
            .where('subject', '==', subject)
            .limit(1);
            
        const snapshot = await q.get();
        if (!snapshot.empty) {
            return NextResponse.json({ 
                noteId: snapshot.docs[0].id, 
                message: "Note already exists" 
            });
        }
    }

    // --- 2. CREDIT & PLAN CHECK ---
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
      6. If a concept is complex (e.g., anatomy, physics forces, chemical structures), insert a tag like  within the markdown content to trigger a diagram.
      
      OUTPUT JSON SCHEMA:
      {
        "title": "Clear Title of the Note",
        "emoji": "📚",
        "summary": "2-3 sentence overview...",
        "content": "# Main Heading\\n\\n## Subheading\\nContent...\\n

[Image of DNA double helix structure]
",
        "tags": ["tag1", "tag2"]
      }
    `;

    // --- 4. GENERATE CONTENT ---
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const responseText = response.text();
    
    // ✅ Capture Token Usage
    const usage = response.usageMetadata;

    let generatedNote;
    try {
        generatedNote = JSON.parse(responseText);
    } catch (e) {
        const cleanText = responseText.replace(/```json|```/g, '').trim();
        generatedNote = JSON.parse(cleanText);
    }

    // --- 5. SAVE TO FIRESTORE ---
    const noteRef = await adminDb.collection('ai_notes').add({
      userId,
      subject,
      topic,
      topic_normalized: topic.toLowerCase().trim(),
      title: generatedNote.title,
      emoji: generatedNote.emoji,
      summary: generatedNote.summary,
      content: generatedNote.content,
      tags: generatedNote.tags || [],
      createdAt: new Date(),
      views: 0,
      ratingSum: 0,
      ratingCount: 0,
      accessMethod: usageCheck.reason
    });

    // --- 6. TRACK API COST (NEW) ---
    if (userId && usage) {
        await trackApiCost({
            userId: userId,
            feature: 'ai_note_gen',
            model: MODEL_NAME,
            inputTokens: usage.promptTokenCount,
            outputTokens: usage.candidatesTokenCount,
            estReads: 1,  // Deduplication check
            estWrites: 1, // Saving the note
            metadata: { 
                subject, 
                topic, 
                noteId: noteRef.id,
                accessMethod: usageCheck.reason 
            }
        });
    }

    // --- 7. DEDUCT CREDIT ---
    await deductCreditIfUsed(userId, usageCheck);

    // --- 8. RETURN RESPONSE ---
    return NextResponse.json({ 
      noteId: noteRef.id,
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