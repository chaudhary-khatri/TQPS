import { NextRequest, NextResponse } from 'next/server';
// This import now works correctly because `storage` is exported
import { db, storage } from '@/lib/firebaseAdmin'; 
import { FieldValue } from 'firebase-admin/firestore';

// Define the type for our banner data
interface Banner {
    id: string;
    alt: string;
    imageUrl: string;
    createdAt?: FieldValue;
}

// GET handler to fetch all banners from Firestore
export async function GET() {
    try {
        const bannersRef = db.collection('banners');
        const snapshot = await bannersRef.orderBy('createdAt', 'desc').get();

        if (snapshot.empty) {
            return NextResponse.json([]);
        }

        const banners: Omit<Banner, 'createdAt'>[] = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                alt: data.alt,
                imageUrl: data.imageUrl,
            };
        });

        return NextResponse.json(banners);
    } catch (error) {
        console.error('Firestore GET Error:', error);
        return NextResponse.json({ success: false, message: 'Something went wrong' }, { status: 500 });
    }
}

// POST handler to upload to Firebase Storage and save metadata to Firestore
export async function POST(request: NextRequest) {
    try {
        const data = await request.formData();
        const file: File | null = data.get('file') as unknown as File;
        const alt: string | null = data.get('alt') as string;

        if (!file || !alt) {
            return NextResponse.json({ success: false, message: 'Missing file or alt text' }, { status: 400 });
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        // Upload file to Firebase Storage
        const bucket = storage.bucket();
        const filename = `${Date.now()}-${file.name.replace(/\s/g, '_')}`;
        const fileUpload = bucket.file(`banners/${filename}`);

        await fileUpload.save(buffer, {
            metadata: {
                contentType: file.type,
            },
        });
        
        // Make the file public
        await fileUpload.makePublic();
        const publicUrl = fileUpload.publicUrl();

        // Save metadata to Firestore
        const bannersRef = db.collection('banners');
        const newBannerDoc = await bannersRef.add({
            alt: alt,
            imageUrl: publicUrl,
            createdAt: FieldValue.serverTimestamp(),
        });

        const newBanner: Omit<Banner, 'createdAt'> = {
            id: newBannerDoc.id,
            alt,
            imageUrl: publicUrl,
        };

        return NextResponse.json({ success: true, banner: newBanner });
    } catch (error) {
        console.error('Firebase POST Error:', error);
        return NextResponse.json({ success: false, message: 'Something went wrong' }, { status: 500 });
    }
}

// DELETE handler to remove from Firestore and Firebase Storage
export async function DELETE(request: NextRequest) {
    try {
        const { id } = await request.json();
        if (!id) {
            return NextResponse.json({ success: false, message: 'Banner ID is required' }, { status: 400 });
        }

        const bannerRef = db.collection('banners').doc(id);
        const doc = await bannerRef.get();

        if (!doc.exists) {
            return NextResponse.json({ success: false, message: 'Banner not found' }, { status: 404 });
        }

        const { imageUrl } = doc.data() as { imageUrl: string };

        // 1. Delete the image file from Firebase Storage
        try {
            const bucket = storage.bucket();
            const filePath = new URL(imageUrl).pathname.split('/').slice(2).join('/');
            await bucket.file(decodeURIComponent(filePath)).delete();
        } catch (storageError) {
             console.error(`Failed to delete file from Storage: ${imageUrl}`, storageError);
        }
        
        // 2. Delete the document from Firestore
        await bannerRef.delete();
        
        return NextResponse.json({ success: true, message: 'Banner deleted successfully' });
    } catch (error) {
        console.error('Firebase DELETE Error:', error);
        return NextResponse.json({ success: false, message: 'Something went wrong' }, { status: 500 });
    }
}