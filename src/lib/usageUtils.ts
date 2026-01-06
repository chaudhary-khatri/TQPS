import { db as adminDb } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';

interface UsageCheckResult {
  allowed: boolean;
  reason?: 'monthly_quota' | 'credit';
  error?: string;
  remaining?: number;
}

const MONTHLY_FREE_LIMIT = 5;

export async function checkUsageLimit(
  userId: string, 
  actionType: 'mock_test' | 'ai_note' | 'exam_prep' 
): Promise<UsageCheckResult> {
  
  if (!userId) return { allowed: false, error: "User ID required" };

  const userRef = adminDb.collection('users').doc(userId);
  const userDoc = await userRef.get();
  const userData = userDoc.data() || {};

  // 1. CHECK MONTHLY QUOTA
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${now.getMonth() + 1}`;
  
  // If user has never used quota or it's a new month, they effectively start at 0 used
  const lastReset = userData.lastQuotaResetMonth || "";
  const monthlyUsed = lastReset === currentMonth ? (userData.monthlyQuotaUsed || 0) : 0;

  if (monthlyUsed < MONTHLY_FREE_LIMIT) {
    return { 
      allowed: true, 
      reason: 'monthly_quota', 
      remaining: MONTHLY_FREE_LIMIT - monthlyUsed 
    };
  }

  // 2. CHECK PURCHASED/REFERRAL CREDITS
  const credits = userData.credits || 0;
  if (credits > 0) {
    return { allowed: true, reason: 'credit', remaining: credits };
  }

  // 3. BLOCK ACCESS WITH UPSELL
  return { 
    allowed: false, 
    error: "Monthly limit reached. Recharge for ₹59 or refer a friend to get more credits!" 
  };
}

export async function deductCreditIfUsed(userId: string, checkResult: UsageCheckResult) {
  const userRef = adminDb.collection('users').doc(userId);
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${now.getMonth() + 1}`;

  if (checkResult.reason === 'monthly_quota') {
    // Increment monthly counter and update the reset month tracker
    await userRef.update({
      monthlyQuotaUsed: FieldValue.increment(1),
      lastQuotaResetMonth: currentMonth
    });
  } else if (checkResult.reason === 'credit') {
    // Deduct from lifetime credits (Referral/Paid)
    await userRef.update({
      credits: FieldValue.increment(-1)
    });
  }
}