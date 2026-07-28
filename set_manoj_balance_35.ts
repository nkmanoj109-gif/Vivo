console.log("STEP 1: Starting script immediately...");
import { initializeApp } from "firebase/app";
console.log("STEP 2: Imported firebase/app");
import { getFirestore, doc, getDoc, updateDoc } from "firebase/firestore";
console.log("STEP 3: Imported firebase/firestore");
import * as fs from "fs";
import * as path from "path";
console.log("STEP 4: Imported other core packages");

async function run() {
  try {
    console.log("STEP 5: Locating firebase-applet-config.json...");
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    console.log("STEP 6: Initializing app...");
    const app = initializeApp(config);
    console.log("STEP 7: Initializing firestore...");
    const db = getFirestore(app, config.firestoreDatabaseId);

    console.log("STEP 8: Fetching user document...");
    const uId = "w4bng6sn5";
    const userRef = doc(db, "users", uId);
    const snap = await getDoc(userRef);
    console.log("STEP 9: Fetch complete. Exist:", snap.exists());
    if (!snap.exists()) {
      console.error("Manoj user does not exist in Firestore!");
      process.exit(1);
    }

    const userData = snap.data();
    const currentBalance = userData.balance || 0;
    const targetBalance = 35;
    const difference = currentBalance - targetBalance;

    console.log(`STEP 10: Current Balance = ₹${currentBalance}, target = ₹${targetBalance}, difference to deduct = ₹${difference}`);

    const txId = "tx_manoj_deduction_166";
    const adjustmentTx = {
      id: txId,
      amount: -difference,
      type: "ADMIN_ADJUSTMENT",
      category: "Adjustment",
      description: "Admin Debit: Wallet amount adjusted to ₹35",
      date: new Date().toISOString()
    };

    let updatedTxs = userData.transactions || [];
    updatedTxs = updatedTxs.filter((tx: any) => tx && tx.id !== txId);
    updatedTxs = [adjustmentTx, ...updatedTxs];

    console.log("STEP 11: Updating Firestore user balance...");
    await updateDoc(userRef, {
      balance: targetBalance,
      transactions: updatedTxs
    });
    console.log("STEP 12: Firestore update finished successfully.");

    console.log("STEP 13: Updating local backup_db.json...");
    const backupPath = path.join(process.cwd(), "backup_db.json");
    if (fs.existsSync(backupPath)) {
      const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
      const uIdx = backup.users.findIndex((u: any) => u && (u.id === uId || u.phone === userData.phone));
      if (uIdx !== -1) {
        const localUser = backup.users[uIdx];
        localUser.balance = targetBalance;
        if (!localUser.transactions) localUser.transactions = [];
        localUser.transactions = localUser.transactions.filter((tx: any) => tx && tx.id !== txId);
        localUser.transactions = [adjustmentTx, ...localUser.transactions];
        console.log("STEP 14: Local user updated inside backup object.");
      }
      fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
      console.log("STEP 15: backup_db.json written successfully.");
    }

  } catch (err: any) {
    console.error("STEP ERR:", err.message);
  } finally {
    console.log("STEP 16: Exiting script.");
    process.exit(0);
  }
}

run();
