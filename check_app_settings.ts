import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import * as fs from "fs";
import * as path from "path";

async function run() {
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) {
      console.error("firebase-applet-config.json not found!");
      process.exit(1);
    }
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const app = initializeApp(config);
    const db = getFirestore(app, config.firestoreDatabaseId);

    console.log("=== CHECKING PERMITTED COLLECTIONS IN FIRESTORE ===");
    const collections = ["appSettings", "promoCodes", "marketAssets"];
    for (const colName of collections) {
      try {
        const snap = await getDocs(collection(db, colName));
        console.log(`\nCollection '${colName}': Found ${snap.size} documents:`);
        snap.forEach(docSnap => {
          console.log(`- ID: ${docSnap.id}, Data:`, JSON.stringify(docSnap.data(), null, 2));
        });
      } catch (colErr: any) {
        console.warn(`\nCollection '${colName}' failed with:`, colErr.message);
      }
    }

  } catch (error) {
    console.error("Error executing script:", error);
  } finally {
    process.exit(0);
  }
}

run();
