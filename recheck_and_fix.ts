import { initializeApp } from "firebase/app";
import { getFirestore, doc, updateDoc, getDoc } from "firebase/firestore";
import * as fs from "fs";
import * as path from "path";

async function run() {
  try {
    const backupPath = path.join(process.cwd(), "backup_db.json");
    if (!fs.existsSync(backupPath)) {
      console.error("backup_db.json not found!");
      process.exit(1);
    }
    const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
    
    // Load firebase config info
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const app = initializeApp(config);
    const db = getFirestore(app, config.firestoreDatabaseId);

    console.log("=== EXAMINING USER +917752918977 (xfji4zc9q) ===");
    let u1 = backup.users.find((u: any) => u && (u.id === "xfji4zc9q" || u.phone === "+917752918977"));
    if (u1) {
      console.log("Local User:", { id: u1.id, phone: u1.phone, balance: u1.balance, isAdminOverridden: u1.isAdminOverridden });
      // Force set to 8000 rs
      u1.balance = 8000;
      u1.isAdminOverridden = true;
      
      // Ensure there is the 8000 credit transaction
      const hasTx = (u1.transactions || []).some((t: any) => t.amount === 8000 && t.type === "ADMIN_ADJUSTMENT");
      if (!hasTx) {
        const tx = {
          id: "tx_man_" + Date.now(),
          type: "ADMIN_ADJUSTMENT",
          category: "Adjustment",
          amount: 8000,
          date: new Date().toISOString(),
          description: "System Credit: Commission (Admin Adjustment)"
        };
        u1.transactions = [tx, ...(u1.transactions || [])];
      }
      
      // Update Firestore
      const userRef = doc(db, "users", u1.id);
      await updateDoc(userRef, {
        balance: 8000,
        isAdminOverridden: true,
        transactions: u1.transactions
      });
      console.log("Adjusted & Synced User +917752918977 successfully!");
    } else {
      console.log("User +917752918977 not found in backup!");
    }

    console.log("\n=== EXAMINING USER +917848896978 (e3anwc0rw) ===");
    let u2 = backup.users.find((u: any) => u && (u.id === "e3anwc0rw" || u.phone === "+917848896978"));
    if (u2) {
      console.log("Local User:", { id: u2.id, phone: u2.phone, balance: u2.balance, isAdminOverridden: u2.isAdminOverridden });
      // Force set to 0 as they withdrew 2000 rs
      u2.balance = 0;
      u2.isAdminOverridden = true;
      
      // Ensure there is a matching 2000 withdrawal debit transaction
      const hasWithTx = (u2.transactions || []).some((t: any) => t.amount === 2000 && t.type === "WITHDRAWAL");
      if (!hasWithTx) {
        const tx = {
          id: "tx_with_" + Date.now(),
          type: "WITHDRAWAL",
          category: "Admin Adjustment",
          amount: 2000,
          date: new Date().toISOString(),
          description: "System balance adjustment by administrator (Deducted 2000rs)"
        };
        u2.transactions = [tx, ...(u2.transactions || [])];
      }

      // Update Firestore
      const userRef2 = doc(db, "users", u2.id);
      await updateDoc(userRef2, {
        balance: 0,
        isAdminOverridden: true,
        transactions: u2.transactions
      });
      console.log("Adjusted & Synced User +917848896978 successfully!");
    } else {
      console.log("User +917848896978 not found in backup!");
    }

    // Save final backup
    fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
    console.log("\nbackup_db.json saved successfully!");

  } catch (err) {
    console.error("Error executing script:", err);
  }
}

run();
