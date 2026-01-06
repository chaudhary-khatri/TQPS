import { db } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";

interface RateLimitResult {
  success: boolean;
  message?: string;
}

/**
 * simpleRateLimit
 * Enforces a limit of X requests per Y minutes for a given identifier (IP or User ID).
 * @param identifier Unique key (e.g., user IP address)
 * @param limit Max requests allowed
 * @param windowSeconds Time window in seconds
 */
export async function rateLimit(
  identifier: string, 
  limit: number = 5, 
  windowSeconds: number = 3600 // Default: 1 hour
): Promise<RateLimitResult> {
  if (!identifier) return { success: true }; // Skip if no ID (dev mode)

  const docRef = db.collection("rate_limits").doc(identifier);
  const now = Date.now();
  
  try {
    const doc = await docRef.get();
    
    if (!doc.exists) {
      // First request
      await docRef.set({
        count: 1,
        windowStart: now,
        lastRequest: now
      });
      return { success: true };
    }

    const data = doc.data();
    const windowStart = data?.windowStart || now;
    const count = data?.count || 0;

    // Check if window has expired
    if (now - windowStart > windowSeconds * 1000) {
      // Reset window
      await docRef.set({
        count: 1,
        windowStart: now,
        lastRequest: now
      });
      return { success: true };
    }

    // Check limit
    if (count >= limit) {
      return { 
        success: false, 
        message: `Rate limit exceeded. Try again in ${Math.ceil((windowSeconds * 1000 - (now - windowStart)) / 60000)} minutes.` 
      };
    }

    // Increment count
    await docRef.update({
      count: FieldValue.increment(1),
      lastRequest: now
    });

    return { success: true };

  } catch (error) {
    console.error("Rate limit error:", error);
    // Fail open (allow request) if DB error to prevent blocking valid users during outages
    return { success: true }; 
  }
}