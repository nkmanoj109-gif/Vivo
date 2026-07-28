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

    console.log("Searching Firestore...");

    // Search users
    const usersSnap = await getDocs(collection(db, "users"));
    console.log(`Checking ${usersSnap.size} users for withdrawals / transactions...`);
    
    usersSnap.forEach(docSnap => {
      const u = docSnap.data();
      const phone = u.phone || "N/A";
      
      // Check transactions
      if (u.transactions) {
        u.transactions.forEach((tx: any) => {
          const txStr = JSON.stringify(tx);
          if (txStr.includes("W7355") || txStr.includes("W672") || txStr.includes("4755") || txStr.includes("5087")) {
            console.log(`MATCH IN USER TRANSACTION! User ID: ${docSnap.id}, Phone: ${phone}`);
            console.log("Transaction:", tx);
          }
        });
      }

      // Check withdrawals in user object if any
      const uStr = JSON.stringify(u);
      if (uStr.includes("W7355") || uStr.includes("W672") || uStr.includes("4755") || uStr.includes("5087")) {
        console.log(`MATCH IN USER DATA! User ID: ${docSnap.id}, Phone: ${phone}`);
        console.log("User balance / withdrawal fields:", {
          balance: u.balance,
          withdrawalRequests: u.withdrawalRequests,
          withdrawals: u.withdrawals
        });
      }
    });

    // Search withdrawalRequests collection
    const withSnap = await getDocs(collection(db, "withdrawalRequests"));
    console.log(`Checking ${withSnap.size} global withdrawalRequests...`);
    withSnap.forEach(docSnap => {
      const w = docSnap.data();
      const wStr = JSON.stringify(w);
      if (wStr.includes("W7355") || wStr.includes("W672") || wStr.includes("4755") || wStr.includes("5087") || docSnap.id.includes("W7355") || docSnap.id.includes("W672")) {
        console.log(`MATCH IN GLOBAL withdrawalRequests! Doc ID: ${docSnap.id}`);
        console.log("Data:", w);
      }
    });

    // Let's also check backup_db.json
    const backupPath = path.join(process.cwd(), "backup_db.json");
    if (fs.existsSync(backupPath)) {
      const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
      console.log("\nChecking backup_db.json...");
      
      backup.users.forEach((u: any) => {
        const uStr = JSON.stringify(u);
        if (uStr.includes("W7355") || uStr.includes("W672") || uStr.includes("4755") || uStr.includes("5087")) {
          console.log(`MATCH IN BACKUP USER! Phone: ${u.phone || "N/A"}`);
          if (u.transactions) {
            u.transactions.forEach((tx: any) => {
              const txStr = JSON.stringify(tx);
              if (txStr.includes("W7355") || txStr.includes("W672") || txStr.includes("4755") || txStr.includes("5087")) {
                console.log("Backup Tx:", tx);
              }
            });
          }
        }
      });

      if (backup.withdrawalRequests) {
        backup.withdrawalRequests.forEach((w: any) => {
          const wStr = JSON.stringify(w);
          if (wStr.includes("W7355") || wStr.includes("W672") || wStr.includes("4755") || wStr.includes("5087")) {
            console.log("MATCH IN BACKUP GLOBAL withdrawalRequests! ID:", w.id, w);
          }
        });
      }
    }

  } catch (err) {
    console.error("Error:", err);
  } finally {
    process.exit(0);
  }
}

run();
