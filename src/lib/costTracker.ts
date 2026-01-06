import { db as adminDb } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';

/**
 * 💰 Official Pricing Configuration (Jan 2026)
 * Prices are in USD per 1 Million Tokens
 */
const PRICING = {
  // Budget-friendly model for high volume
  'gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
  // Standard performance model
  'gemini-2.5-flash':      { input: 0.30, output: 1.20 },
  // Legacy support for older routes
  'gemini-1.5-flash':      { input: 0.075, output: 0.30 },
};

interface CostParams {
  userId: string;
  feature: string; // e.g., 'dashboard_insights', 'ai_note'
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Tracks the financial cost of an API call and updates the global admin stats.
 */
export async function trackApiCost({ userId, feature, model, inputTokens, outputTokens }: CostParams) {
  try {
    // 1. Determine Pricing Rate (default to Flash-Lite if unknown)
    const rates = PRICING[model as keyof typeof PRICING] || PRICING['gemini-2.5-flash-lite'];
    
    // 2. Calculate Cost (Tokens / 1M * Rate)
    const inputCost = (inputTokens / 1_000_000) * rates.input;
    const outputCost = (outputTokens / 1_000_000) * rates.output;
    const totalCost = inputCost + outputCost;

    // 3. Update Global Admin Stats (Atomic Increment)
    // This allows your dashboard to show total spent without querying logs
    await adminDb.doc('site_stats/costs').set({
      totalCost: FieldValue.increment(totalCost),
      totalTokens: FieldValue.increment(inputTokens + outputTokens),
      totalRequests: FieldValue.increment(1),
      lastUpdated: new Date()
    }, { merge: true });

    // 4. Log detailed usage for internal auditing
    await adminDb.collection('usage_logs').add({
      userId,
      feature,
      model,
      inputTokens,
      outputTokens,
      cost: totalCost,
      timestamp: new Date()
    });

    console.log(`💰 [${feature}] Cost Tracked: $${totalCost.toFixed(6)}`);

  } catch (error) {
    console.error("Failed to track costs:", error);
  }
}