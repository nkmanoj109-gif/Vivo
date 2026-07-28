import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, updateDoc } from "firebase/firestore";
import * as fs from "fs";
import * as path from "path";

async function run() {
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const app = initializeApp(config);
    const db = getFirestore(app, config.firestoreDatabaseId);

    const uId = "w4bng6sn5";
    const userRef = doc(db, "users", uId);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      console.error("User does not exist in Firestore!");
      process.exit(1);
    }

    const userData = snap.data();
    const currentBalance = Number(userData.balance) || 0;
    const targetBalance = currentBalance + 20;

    console.log(`Current Balance = ₹${currentBalance}, adding ₹20, target = ₹${targetBalance}`);

    const txId = "tx_daily_income_immediate_" + Date.now();
    const adjustmentTx = {
      id: txId,
      amount: 20,
      type: "INCOME",
      category: "Daily Income",
      description: `Daily Income: ₹20 added immediately (balance adjusted to ₹${targetBalance})`,
      date: new Date().toISOString()
    };

    let updatedTxs = userData.transactions || [];
    updatedTxs = [adjustmentTx, ...updatedTxs];

    console.log("Updating Firestore user balance and transactions...");
    await updateDoc(userRef, {
      balance: targetBalance,
      transactions: updatedTxs
    });
    console.log("Firestore update finished successfully.");

    console.log("Updating local backup_db.json...");
    const backupPath = path.join(process.cwd(), "backup_db.json");
    if (fs.existsSync(backupPath)) {
      const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
      const uIdx = backup.users.findIndex((u: any) => u && (u.id === uId || u.phone === userData.phone));
      if (uIdx !== -1) {
        const localUser = backup.users[uIdx];
        localUser.balance = targetBalance;
        if (!localUser.transactions) localUser.transactions = [];
        localUser.transactions = [adjustmentTx, ...localUser.transactions];
        console.log("Local user updated inside backup object.");
      }
      fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
      console.log("backup_db.json written successfully.");
    }

  } catch (err: any) {
    console.error("Error:", err.message);
  } finally {
    console.log("Exiting script.");
    process.exit(0);
  }
}

run();
