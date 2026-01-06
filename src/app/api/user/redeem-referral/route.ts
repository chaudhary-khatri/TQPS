import { NextRequest, NextResponse } from 'next/server';
import { db as adminDb } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req: NextRequest) {
  try {
    const { userId, referralCode } = await req.json();

    if (!userId || !referralCode) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: "Server Configuration Error" }, { status: 500 });
    }

    const cleanCode = referralCode.trim();
    const userRef = adminDb.collection('users').doc(userId);

    const result = await adminDb.runTransaction(async (t) => {
      const userDoc = await t.get(userRef);
      if (!userDoc.exists) throw new Error("User not found");
      
      const userData = userDoc.data();
      if (userData?.redeemedReferral) throw new Error("Referral already claimed");
      
      // Prevent self-referral
      if (userData?.myReferralCode === cleanCode || userId === cleanCode) {
        throw new Error("Cannot use your own code");
      }

      // 🔍 FIND REFERRER (Smart Lookup)
      // 1. Try finding by readable code first (e.g. RAHUL902)
      const codeQuery = await adminDb.collection('users')
        .where('myReferralCode', '==', cleanCode)
        .limit(1)
        .get();

      let referrerDoc;

      if (!codeQuery.empty) {
        referrerDoc = codeQuery.docs[0];
      } else {
        // 2. Fallback: Try finding by User ID (Legacy support)
        const uidDoc = await t.get(adminDb.collection('users').doc(cleanCode));
        if (uidDoc.exists) {
            referrerDoc = uidDoc;
        }
      }

      if (!referrerDoc || !referrerDoc.exists) {
         throw new Error("Invalid Referral Code. User does not exist.");
      }

      // Apply Credits
      t.update(userRef, {
        redeemedReferral: true,
        referredBy: referrerDoc.id,
        credits: FieldValue.increment(5) 
      });

      t.update(referrerDoc.ref, {
        credits: FieldValue.increment(5),
        referralCount: FieldValue.increment(1)
      });

      return { success: true };
    });

    return NextResponse.json(result);

  } catch (error: any) {
    console.error("Redeem API Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" }, 
      { status: error.message?.includes("Invalid") || error.message?.includes("claimed") ? 400 : 500 }
    );
  }
}