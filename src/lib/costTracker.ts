import { db as adminDb } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';

/**
 * 💰 Pricing Configuration (USD)
 * Based on Google Cloud & Firebase Pricing (US-Multi-region)
 */
const PRICING = {
  // Gemini Models (Per 1M Tokens)
  'gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
  'gemini-2.5-flash':      { input: 0.30, output: 1.20 },
  'gemini-1.5-flash':      { input: 0.075, output: 0.30 },
  'gemini-1.5-pro':        { input: 3.50, output: 10.50 },
  
  // Firestore (Per 100,000 operations)
  firestore: {
    read: 0.06,  // $0.06 per 100k reads
    write: 0.18, // $0.18 per 100k writes
    delete: 0.02 // $0.02 per 100k deletes
  }
};

interface CostParams {
  userId: string;
  feature: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  // New: Infrastructure Estimates
  estReads?: number;  // Database reads performed during this action
  estWrites?: number; // Database writes performed (excluding this log)
  metadata?: Record<string, any>;
}

export async function trackApiCost({ 
  userId, feature, model, inputTokens, outputTokens, 
  estReads = 0, estWrites = 0, metadata = {} 
}: CostParams) {
  try {
    // 1. Calculate AI Cost
    // ✅ FIX: Handle the Union Type conflict. 
    // We check if the fetched rate object actually has an 'input' property.
    const rawRate = PRICING[model as keyof typeof PRICING];
    
    // Type Guard: Ensure it's a Model Rate (has input), otherwise fallback to default
    const modelRates = (rawRate && 'input' in rawRate) 
        ? rawRate 
        : PRICING['gemini-1.5-flash'];

    const aiCost = ((inputTokens / 1_000_000) * modelRates.input) + 
                   ((outputTokens / 1_000_000) * modelRates.output);

    // 2. Calculate Infrastructure Cost
    // Note: Logging this event itself causes ~4 writes (Global, Daily, User, Log doc)
    const totalWrites = estWrites + 4; 
    const infraCost = ((estReads / 100_000) * PRICING.firestore.read) +
                      ((totalWrites / 100_000) * PRICING.firestore.write);

    const totalCost = aiCost + infraCost;
    const totalTokens = inputTokens + outputTokens;

    // 3. Prepare Batch
    const batch = adminDb.batch();
    const timestamp = new Date();
    const dateKey = timestamp.toISOString().split('T')[0];

    // Global Stats
    const globalRef = adminDb.doc('site_stats/costs');
    batch.set(globalRef, {
      totalCost: FieldValue.increment(totalCost),
      aiCost: FieldValue.increment(aiCost),
      infraCost: FieldValue.increment(infraCost), // Track separately
      totalTokens: FieldValue.increment(totalTokens),
      totalRequests: FieldValue.increment(1),
      lastUpdated: timestamp
    }, { merge: true });

    // Daily Analytics
    const dailyRef = adminDb.doc(`analytics/ai_usage_${dateKey}`);
    batch.set(dailyRef, {
      date: dateKey,
      totalCost: FieldValue.increment(totalCost),
      [`features.${feature}`]: FieldValue.increment(totalCost)
    }, { merge: true });

    // User Profile
    if (userId && userId !== 'guest') {
        const userRef = adminDb.doc(`users/${userId}`);
        batch.set(userRef, {
            aiUsage: {
                lifetimeCost: FieldValue.increment(totalCost),
                requestCount: FieldValue.increment(1),
                lastUsed: timestamp
            }
        }, { merge: true });
    }

    // Detailed Log
    const logRef = adminDb.collection('usage_logs').doc();
    batch.set(logRef, {
      userId,
      feature,
      model,
      tokens: totalTokens,
      aiCost,     // Store separated costs
      infraCost,
      totalCost,  // Store combined cost
      reads: estReads,
      writes: totalWrites,
      timestamp,
      ...metadata
    });

    await batch.commit();

  } catch (error) {
    console.error("❌ Failed to track costs:", error);
  }
}