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

    console.log("=== FIRESTORE USERS ===");
    const usersSnap = await getDocs(collection(db, "users"));
    console.log(`Found ${usersSnap.size} users:`);
    usersSnap.forEach(docSnap => {
      const u = docSnap.data();
      console.log(`- ID: ${docSnap.id}, Phone: ${u.phone || "N/A"}, Balance: ${u.balance || 0}, InvCount: ${u.investments?.length || 0}, TxCount: ${u.transactions?.length || 0}`);
      if (u.investments && u.investments.length > 0) {
        console.log("  Investments:", JSON.stringify(u.investments));
      }
      if (u.transactions && u.transactions.length > 0) {
        console.log("  Transactions:", JSON.stringify(u.transactions));
      }
    });

    console.log("\n=== FIRESTORE DEPOSITS ===");
    const depSnap = await getDocs(collection(db, "depositRequests"));
    console.log(`Found ${depSnap.size} deposit requests:`);
    depSnap.forEach(docSnap => {
      const d = docSnap.data();
      console.log(`- ID: ${docSnap.id}, UserId: ${d.userId}, Amount: ${d.amount}, Status: ${d.status}, Date: ${d.date}`);
    });

    console.log("\n=== FIRESTORE WITHDRAWALS ===");
    const withSnap = await getDocs(collection(db, "withdrawalRequests"));
    console.log(`Found ${withSnap.size} withdrawal requests:`);
    withSnap.forEach(docSnap => {
      const w = docSnap.data();
      console.log(`- ID: ${docSnap.id}, UserId: ${w.userId}, Amount: ${w.amount}, Status: ${w.status}, Date: ${w.date}`);
    });

  } catch (error) {
    console.error("Error executing script:", error);
  } finally {
    process.exit(0);
  }
}

run();
