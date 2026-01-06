// scripts/setMultipleAdmins.js

const admin = require("firebase-admin");

// Load the service account key
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

// Replace with an array of UIDs you want to grant admin privileges
const adminUIDs = [
  "QmX96u8LgfOQpq00uXFuPFLWUx43",
  "hHFza54EXuN6DNF8ooXomdAa4Bg1",
];

Promise.all(
  adminUIDs.map((uid) =>
    admin
      .auth()
      .setCustomUserClaims(uid, { admin: true })
      .then(() => {
        console.log(`Successfully set admin claim for user ${uid}`);
      })
      .catch((error) => {
        console.error(`Error setting admin claim for user ${uid}:`, error);
      })
  )
)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Error setting admin claims:", error);
    process.exit(1);
  });
