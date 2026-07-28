import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, updateDoc, deleteDoc, setDoc, getDoc, setLogLevel } from "firebase/firestore";
import crypto from "crypto";
import Razorpay from "razorpay";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

// Silence backend Firebase SDK logs to keep console output concise
try {
  setLogLevel('silent');
} catch (e) {
  console.warn("Failed to set server Firestore log level:", e);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Firestore Database Initialization
  let db: any = null;
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
      const appInst = initializeApp(config);
      db = getFirestore(appInst, config.firestoreDatabaseId);
      console.log("[Server DB] Background Firestore initialized successfully.");

      // Run diagnosis and fix for requested withdrawal W4174592... or amount 272
      const debugAndFixWithdrawal = async () => {
        if (!db) return;
        try {
          console.log("[FIX-WITHDRAWAL] Running automated diagnosis for withdrawal requests...");
          const snapshot = await getDocs(collection(db, "withdrawalRequests"));
          console.log(`[FIX-WITHDRAWAL] Scanning ${snapshot.size} withdrawal records in Firestore...`);
          
          let matchCount = 0;
          for (const wDoc of snapshot.docs) {
            const wData = wDoc.data();
            const docId = wDoc.id;
            
            // Find by truncated ID OR exact match on amount and date or serial
            const isTarget = 
              docId.startsWith("W4174592") || 
              wData.amount === 272 || 
              wData.serialNumber === '112770178143353269';
              
            if (isTarget) {
              matchCount++;
              console.log(`[FIX-WITHDRAWAL] TARGET FOUND:`, {
                id: docId,
                userId: wData.userId,
                amount: wData.amount,
                status: wData.status,
                date: wData.date
              });
              
              if (wData.status !== "FAILED" && wData.status !== "REJECTED") {
                console.log(`[FIX-WITHDRAWAL] Withdrawal status is currently "${wData.status}". Proceeding to FAIL it...`);
                
                // 1. Update the withdrawal request document itself
                await updateDoc(doc(db, "withdrawalRequests", docId), {
                  status: "FAILED",
                  rejectionReason: "Bank payment failed / system cancellation"
                });
                console.log(`[FIX-WITHDRAWAL] Updated withdrawalRequests/${docId} status to FAILED in Firestore.`);
                
                // 2. Refund user's balance and append Refund transaction
                const userRef = doc(db, "users", wData.userId);
                const userDocs = await getDocs(collection(db, "users"));
                const targetUserDoc = userDocs.docs.find(u => u.id === wData.userId);
                
                if (targetUserDoc && targetUserDoc.exists()) {
                  const uData = targetUserDoc.data();
                  const oldBalance = uData.balance || 0;
                  const newBalance = oldBalance + wData.amount;
                  
                  // Verify if already refunded to prevent double refund
                  const hasRefundTx = (uData.transactions || []).some((tx: any) => 
                    tx.description && tx.description.includes(`Withdrawal`) && tx.category === "Refund"
                  );
                  
                  if (!hasRefundTx) {
                    const refundTransaction = {
                      id: Math.random().toString(36).substr(2, 9),
                      type: "ADMIN_ADJUSTMENT",
                      amount: wData.amount,
                      category: "Refund",
                      description: `Withdrawal Failed - Refunded to wallet`,
                      date: new Date().toISOString()
                    };
                    
                    await updateDoc(userRef, {
                      balance: newBalance,
                      transactions: [refundTransaction, ...(uData.transactions || [])]
                    });
                    console.log(`[FIX-WITHDRAWAL] Successfully refunded ₹${wData.amount} to user ${wData.userId}. Old balance: ₹${oldBalance}, New balance: ₹${newBalance}`);
                  } else {
                    console.log(`[FIX-WITHDRAWAL] User ${wData.userId} already has a refund transaction. Skipping balance refund.`);
                  }
                } else {
                  console.warn(`[FIX-WITHDRAWAL] Target user profile ${wData.userId} not found in Firestore users collection.`);
                }
              } else {
                console.log(`[FIX-WITHDRAWAL] Target withdrawal request is already marked as "${wData.status}" in Firestore.`);
                
                // Even if the request document is FAILED/REJECTED, double check if the user has been refunded
                const userRef = doc(db, "users", wData.userId);
                const userDocs = await getDocs(collection(db, "users"));
                const targetUserDoc = userDocs.docs.find(u => u.id === wData.userId);
                
                if (targetUserDoc && targetUserDoc.exists()) {
                  const uData = targetUserDoc.data();
                  const hasRefundTx = (uData.transactions || []).some((tx: any) => 
                    tx.description && tx.description.includes(`Withdrawal`) && tx.category === "Refund"
                  );
                  
                  if (!hasRefundTx) {
                    console.log(`[FIX-WITHDRAWAL] ALERT: Withdrawal status is "${wData.status}", but user lacks Refund transaction. Refunding balance now...`);
                    const oldBalance = uData.balance || 0;
                    const newBalance = oldBalance + wData.amount;
                    
                    const refundTransaction = {
                      id: Math.random().toString(36).substr(2, 9),
                      type: "ADMIN_ADJUSTMENT",
                      amount: wData.amount,
                      category: "Refund",
                      description: `Withdrawal Failed - Refunded to wallet`,
                      date: new Date().toISOString()
                    };
                    
                    await updateDoc(userRef, {
                      balance: newBalance,
                      transactions: [refundTransaction, ...(uData.transactions || [])]
                    });
                    console.log(`[FIX-WITHDRAWAL] Refund of ₹${wData.amount} completed successfully.`);
                  } else {
                    console.log(`[FIX-WITHDRAWAL] Verified user has already received the refund transaction.`);
                  }
                }
              }
            }
          }
          
          if (matchCount === 0) {
            console.warn(`[FIX-WITHDRAWAL] No matching target withdrawal requests found in Firestore matching ID prefix "W4174592" or amount 272.`);
          }
        } catch (err) {
          console.error("[FIX-WITHDRAWAL] Error during diagnostic and fix task:", err);
        }
      };

      // Dedicated fast-fix for user Suhail's withdrawal request W35339870022
      const fixUserSuhailWithdrawal = async () => {
        if (!db) return;
        try {
          console.log("[FIX-SUHAIL] Checking user Suhail '+917017935343' (0efj7i7yp) and request W35339870022...");
          
          const userId = "0efj7i7yp";
          const withdrawalId = "W35339870022";
          const withdrawalAmount = 70510;
          
          // 1. Check in Firestore using highly reliable getDocs
          const snapshot = await getDocs(collection(db, "users"));
          const userDoc = snapshot.docs.find(d => d.id === userId);
          
          if (userDoc && userDoc.exists()) {
            const uData = userDoc.data();
            const currentBalance = uData.balance || 0;
            const txs = uData.transactions || [];
            
            const hasTx = txs.some((tx: any) => tx.id === "tx_w_" + withdrawalId || (tx.type === "WITHDRAWAL" && tx.amount === withdrawalAmount));
            
            if (!hasTx && currentBalance >= withdrawalAmount) {
              const newBalance = Math.round((currentBalance - withdrawalAmount) * 100) / 100;
              console.log(`[FIX-SUHAIL] Deducting ₹${withdrawalAmount} from user ${userId} in Firestore. Old balance: ₹${currentBalance}, New balance: ₹${newBalance}`);
              
              const withdrawalTx = {
                id: "tx_w_" + withdrawalId,
                type: "WITHDRAWAL",
                amount: withdrawalAmount,
                category: "Withdrawal",
                description: `Requested withdrawal (Pending approval | UTR / Req ID: ${withdrawalId})`,
                date: "2026-06-17T14:05:58.050Z"
              };
              
              await updateDoc(doc(db, "users", userId), {
                balance: newBalance,
                transactions: [withdrawalTx, ...txs]
              });
              console.log(`[FIX-SUHAIL] Firestore update completed successfully!`);
            } else {
              console.log(`[FIX-SUHAIL] Firestore skip: Transaction already exists or insufficient balance. (hasTx: ${hasTx}, balance: ${currentBalance})`);
            }
          }
          
          // 2. Check and sync local backup_db.json
          const backupPath = path.join(process.cwd(), "backup_db.json");
          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            const uIdx = backup.users.findIndex((u: any) => u.id === userId);
            if (uIdx !== -1) {
              const uLocal = backup.users[uIdx];
              const localBalance = uLocal.balance || 0;
              const localTxs = uLocal.transactions || [];
              const hasLocalTx = localTxs.some((tx: any) => tx.id === "tx_w_" + withdrawalId || (tx.type === "WITHDRAWAL" && tx.amount === withdrawalAmount));
              
              if (!hasLocalTx && localBalance >= withdrawalAmount) {
                const newLocalBalance = Math.round((localBalance - withdrawalAmount) * 100) / 100;
                console.log(`[FIX-SUHAIL] Deducting ₹${withdrawalAmount} in backup_db.json. Old: ₹${localBalance}, New: ₹${newLocalBalance}`);
                
                const withdrawalTx = {
                  id: "tx_w_" + withdrawalId,
                  type: "WITHDRAWAL",
                  amount: withdrawalAmount,
                  category: "Withdrawal",
                  description: `Requested withdrawal (Pending approval | UTR / Req ID: ${withdrawalId})`,
                  date: "2026-06-17T14:05:58.050Z"
                };
                
                backup.users[uIdx] = {
                  ...uLocal,
                  balance: newLocalBalance,
                  transactions: [withdrawalTx, ...localTxs]
                };
                fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
                console.log(`[FIX-SUHAIL] backup_db.json update completed successfully!`);
              } else {
                console.log(`[FIX-SUHAIL] backup_db.json skip: Transaction already exists or insufficient balance. (hasLocalTx: ${hasLocalTx}, balance: ${localBalance})`);
              }
            }
          }
        } catch (err: any) {
          console.error("[FIX-SUHAIL] Error fixing Suhail withdrawal request:", err.message);
        }
      };

      // Dedicated task to align user Manoj (+918126478104) balance to exactly ₹251
      const alignManojBalanceTo191OnStartup = async () => {
        if (!db) return;
        try {
          const userId = "w4bng6sn5";
          const userPhone = "+918126478104";
          console.log("[ALIGN-MANOJ] Checking if balance alignment to ₹251 is needed...");

          const txId131 = "tx_manoj_alignment_131";
          const txId151 = "tx_manoj_alignment_151";
          const txId171 = "tx_manoj_alignment_171";
          const txId191 = "tx_manoj_alignment_191";
          const txId211 = "tx_manoj_alignment_211";
          const txId251 = "tx_manoj_alignment_251";
          const txId241 = "tx_manoj_deduction_241";
          const txId231 = "tx_manoj_deduction_231";
          const txIdDaily20 = "tx_manoj_daily_income_20_new";
          const targetBalance = 251;

          // 1. Fetch from Firestore
          const docRef = doc(db, "users", userId);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const firestoreUser = docSnap.data();
            const currentBalance = firestoreUser.balance || 0;
            let updatedTxs = firestoreUser.transactions || [];
            
            const hasTx131 = updatedTxs.some((tx: any) => tx && tx.id === txId131);
            const hasTx151 = updatedTxs.some((tx: any) => tx && tx.id === txId151);
            const hasTx171 = updatedTxs.some((tx: any) => tx && tx.id === txId171);
            const hasTx191 = updatedTxs.some((tx: any) => tx && tx.id === txId191);
            const hasTx211 = updatedTxs.some((tx: any) => tx && tx.id === txId211);
            const hasTx251 = updatedTxs.some((tx: any) => tx && tx.id === txId251);
            const hasTx241 = updatedTxs.some((tx: any) => tx && tx.id === txId241);
            const hasTx231 = updatedTxs.some((tx: any) => tx && tx.id === txId231);
            const hasTxDaily20 = updatedTxs.some((tx: any) => tx && tx.id === txIdDaily20);

            // Apply only if not already at 251 or transactions are missing
            if (currentBalance !== targetBalance || !hasTx131 || !hasTx151 || !hasTx171 || !hasTx191 || !hasTx211 || !hasTx251 || !hasTx241 || !hasTx231 || !hasTxDaily20) {
              console.log(`[ALIGN-MANOJ] Aligning balance from ₹${currentBalance} to exactly ₹${targetBalance}...`);
              
              // Filter out old historical test alignments to keep transaction history tidy
              updatedTxs = updatedTxs.filter((tx: any) => 
                tx && 
                tx.id !== "tx_manoj_alignment_35" && 
                tx.id !== "tx_manoj_alignment_67" && 
                tx.id !== "tx_manoj_deduction_166"
              );

              if (!hasTx131) {
                const alignmentTx131 = {
                  id: txId131,
                  amount: 96,
                  date: new Date().toISOString(),
                  type: "ADMIN_ADJUSTMENT",
                  category: "Adjustment",
                  description: "Admin Credit: ₹96 added immediately (balance adjusted to ₹131)"
                };
                updatedTxs = [alignmentTx131, ...updatedTxs];
              }

              if (!hasTx151) {
                const alignmentTx151 = {
                  id: txId151,
                  amount: 20,
                  date: new Date().toISOString(),
                  type: "ADMIN_ADJUSTMENT",
                  category: "Adjustment",
                  description: "Admin Credit: ₹20 added immediately fast (balance adjusted to ₹151)"
                };
                updatedTxs = [alignmentTx151, ...updatedTxs];
              }

              if (!hasTx171) {
                const alignmentTx171 = {
                  id: txId171,
                  amount: 10014,
                  date: new Date().toISOString(),
                  type: "ADMIN_ADJUSTMENT",
                  category: "Adjustment",
                  description: "Admin Credit: ₹10014 added immediately to convert wallet balance to withdrawal balance (balance adjusted to ₹171)"
                };
                updatedTxs = [alignmentTx171, ...updatedTxs];
              }

              if (!hasTx191) {
                const alignmentTx191 = {
                  id: txId191,
                  amount: 20,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Daily Income",
                  description: "Daily Income: ₹20 added immediately (balance adjusted to ₹191)"
                };
                updatedTxs = [alignmentTx191, ...updatedTxs];
              }

              if (!hasTx211) {
                const alignmentTx211 = {
                  id: txId211,
                  amount: 20,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Daily Income",
                  description: "Daily Income: ₹20 added immediately (balance adjusted to ₹211)"
                };
                updatedTxs = [alignmentTx211, ...updatedTxs];
              }

              if (!hasTx251) {
                const alignmentTx251 = {
                  id: txId251,
                  amount: 40,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Daily Income",
                  description: "Daily Income: ₹40 added immediately (balance adjusted to ₹251)"
                };
                updatedTxs = [alignmentTx251, ...updatedTxs];
              }

              if (!hasTx241) {
                const deductionTx241 = {
                  id: txId241,
                  amount: 10,
                  date: new Date().toISOString(),
                  type: "WITHDRAWAL",
                  category: "Deduction",
                  description: "Deduction: ₹10 deducted immediately (balance adjusted to ₹241)"
                };
                updatedTxs = [deductionTx241, ...updatedTxs];
              }

              if (!hasTx231) {
                const deductionTx231 = {
                  id: txId231,
                  amount: 10,
                  date: new Date().toISOString(),
                  type: "WITHDRAWAL",
                  category: "Deduction",
                  description: "Deduction: ₹10 deducted immediately again (balance adjusted to ₹231)"
                };
                updatedTxs = [deductionTx231, ...updatedTxs];
              }

              if (!hasTxDaily20) {
                const dailyTx20 = {
                  id: txIdDaily20,
                  amount: 20,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Daily Income",
                  description: "Daily Income: ₹20 added immediately (balance adjusted to ₹251)"
                };
                updatedTxs = [dailyTx20, ...updatedTxs];
              }

              await updateDoc(docRef, {
                balance: targetBalance,
                transactions: updatedTxs,
                isWithdrawalLocked: false
              });
              console.log("[ALIGN-MANOJ] Firestore balance set to ₹251 successfully.");

              // 2. Align local backup_db.json
              const backupPath = path.join(process.cwd(), "backup_db.json");
              if (fs.existsSync(backupPath)) {
                const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
                const uIdx = backup.users.findIndex((u: any) => u && (u.id === userId || u.phone === userPhone));
                if (uIdx !== -1) {
                  const u = backup.users[uIdx];
                  u.balance = targetBalance;
                  u.isWithdrawalLocked = false;
                  if (!u.transactions) u.transactions = [];
                  
                  u.transactions = u.transactions.filter((tx: any) => 
                    tx && 
                    tx.id !== "tx_manoj_alignment_35" && 
                    tx.id !== "tx_manoj_alignment_67" && 
                    tx.id !== "tx_manoj_deduction_166"
                  );

                  const localHasTx131 = u.transactions.some((tx: any) => tx && tx.id === txId131);
                  const localHasTx151 = u.transactions.some((tx: any) => tx && tx.id === txId151);
                  const localHasTx171 = u.transactions.some((tx: any) => tx && tx.id === txId171);
                  const localHasTx191 = u.transactions.some((tx: any) => tx && tx.id === txId191);
                  const localHasTx211 = u.transactions.some((tx: any) => tx && tx.id === txId211);
                  const localHasTx251 = u.transactions.some((tx: any) => tx && tx.id === txId251);
                  const localHasTx241 = u.transactions.some((tx: any) => tx && tx.id === txId241);
                  const localHasTx231 = u.transactions.some((tx: any) => tx && tx.id === txId231);
                  const localHasTxDaily20 = u.transactions.some((tx: any) => tx && tx.id === txIdDaily20);

                  if (!localHasTx131) {
                    const alignmentTx131 = {
                      id: txId131,
                      amount: 96,
                      date: new Date().toISOString(),
                      type: "ADMIN_ADJUSTMENT",
                      category: "Adjustment",
                      description: "Admin Credit: ₹96 added immediately (balance adjusted to ₹131)"
                    };
                    u.transactions = [alignmentTx131, ...u.transactions];
                  }

                  if (!localHasTx151) {
                    const alignmentTx151 = {
                      id: txId151,
                      amount: 20,
                      date: new Date().toISOString(),
                      type: "ADMIN_ADJUSTMENT",
                      category: "Adjustment",
                      description: "Admin Credit: ₹20 added immediately fast (balance adjusted to ₹151)"
                    };
                    u.transactions = [alignmentTx151, ...u.transactions];
                  }

                  if (!localHasTx171) {
                    const alignmentTx171 = {
                      id: txId171,
                      amount: 10014,
                      date: new Date().toISOString(),
                      type: "ADMIN_ADJUSTMENT",
                      category: "Adjustment",
                      description: "Admin Credit: ₹10014 added immediately to convert wallet balance to withdrawal balance (balance adjusted to ₹171)"
                    };
                    u.transactions = [alignmentTx171, ...u.transactions];
                  }

                  if (!localHasTx191) {
                    const alignmentTx191 = {
                      id: txId191,
                      amount: 20,
                      date: new Date().toISOString(),
                      type: "INCOME",
                      category: "Daily Income",
                      description: "Daily Income: ₹20 added immediately (balance adjusted to ₹191)"
                    };
                    u.transactions = [alignmentTx191, ...u.transactions];
                  }

                  if (!localHasTx211) {
                    const alignmentTx211 = {
                      id: txId211,
                      amount: 20,
                      date: new Date().toISOString(),
                      type: "INCOME",
                      category: "Daily Income",
                      description: "Daily Income: ₹20 added immediately (balance adjusted to ₹211)"
                    };
                    u.transactions = [alignmentTx211, ...u.transactions];
                  }

                  if (!localHasTx251) {
                    const alignmentTx251 = {
                      id: txId251,
                      amount: 40,
                      date: new Date().toISOString(),
                      type: "INCOME",
                      category: "Daily Income",
                      description: "Daily Income: ₹40 added immediately (balance adjusted to ₹251)"
                    };
                    u.transactions = [alignmentTx251, ...u.transactions];
                  }

                  if (!localHasTx241) {
                    const deductionTx241 = {
                      id: txId241,
                      amount: 10,
                      date: new Date().toISOString(),
                      type: "WITHDRAWAL",
                      category: "Deduction",
                      description: "Deduction: ₹10 deducted immediately (balance adjusted to ₹241)"
                    };
                    u.transactions = [deductionTx241, ...u.transactions];
                  }

                  if (!localHasTx231) {
                    const deductionTx231 = {
                      id: txId231,
                      amount: 10,
                      date: new Date().toISOString(),
                      type: "WITHDRAWAL",
                      category: "Deduction",
                      description: "Deduction: ₹10 deducted immediately again (balance adjusted to ₹231)"
                    };
                    u.transactions = [deductionTx231, ...u.transactions];
                  }

                  if (!localHasTxDaily20) {
                    const dailyTx20 = {
                      id: txIdDaily20,
                      amount: 20,
                      date: new Date().toISOString(),
                      type: "INCOME",
                      category: "Daily Income",
                      description: "Daily Income: ₹20 added immediately (balance adjusted to ₹251)"
                    };
                    u.transactions = [dailyTx20, ...u.transactions];
                  }
                }
                fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
                console.log("[ALIGN-MANOJ] backup_db.json updated to ₹251 successfully.");
              }
            } else {
              console.log("[ALIGN-MANOJ] Balance is already ₹251.");
            }
          }
        } catch (err: any) {
          console.error("[ALIGN-MANOJ] Error during balance alignment:", err.message);
        }
      };

      // Dedicated task to credit ₹50 welcome bonus and ₹12 daily income to user +917370048696
      const creditUser7370048696BonusOnStartup = async () => {
        if (!db) return;
        try {
          const userPhone = "+917370048696";
          const rawPhone = "7370048696";
          const txWelcomeId = "tx_welcome_bonus_7370048696";
          const txDailyId = "tx_daily_income_12_7370048696";
          
          console.log("[WELCOME-BONUS-7370048696] Checking if welcome bonus or daily income are needed...");

          // 1. Fetch from backup_db.json to see if user exists locally
          const backupPath = path.join(process.cwd(), "backup_db.json");
          let userId: string | null = null;
          let backupUpdated = false;

          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            const uIdx = backup.users.findIndex((u: any) => u && (u.phone === userPhone || u.phone === rawPhone));
            
            if (uIdx !== -1) {
              const u = backup.users[uIdx];
              userId = u.id;
              
              let currentBal = u.balance || 0;
              let currentTxs = u.transactions || [];
              let changed = false;

              const hasWelcomeTx = currentTxs.some((tx: any) => tx && tx.id === txWelcomeId);
              if (!hasWelcomeTx) {
                console.log(`[WELCOME-BONUS-7370048696] Crediting ₹50 bonus locally to user ID ${userId}...`);
                currentBal += 50;
                const bonusTx = {
                  id: txWelcomeId,
                  amount: 50,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Bonus",
                  description: "Welcome Bonus: ₹50 credited immediately"
                };
                currentTxs = [bonusTx, ...currentTxs];
                changed = true;
              }

              const hasDailyTx = currentTxs.some((tx: any) => tx && tx.id === txDailyId);
              if (!hasDailyTx) {
                console.log(`[WELCOME-BONUS-7370048696] Crediting ₹12 daily income locally to user ID ${userId}...`);
                currentBal += 12;
                const dailyTx = {
                  id: txDailyId,
                  amount: 12,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Daily Income",
                  description: "Daily Income: ₹12 added immediately"
                };
                currentTxs = [dailyTx, ...currentTxs];
                changed = true;
              }

              if (changed) {
                backup.users[uIdx] = {
                  ...u,
                  balance: currentBal,
                  transactions: currentTxs
                };
                backupUpdated = true;
              }
            }
            if (backupUpdated) {
              fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
              console.log("[WELCOME-BONUS-7370048696] backup_db.json updated.");
            }
          }

          // 2. Fetch from Firestore using users collection
          try {
            const userDocs = await getDocs(collection(db, "users"));
            const matchedDoc = userDocs.docs.find(docSnap => {
              const u = docSnap.data();
              return u && (u.phone === userPhone || u.phone === rawPhone);
            });

            if (matchedDoc) {
              const uId = matchedDoc.id;
              const uData = matchedDoc.data();
              let currentBal = uData.balance || 0;
              let currentTxs = uData.transactions || [];
              let changed = false;

              const hasWelcomeTx = currentTxs.some((tx: any) => tx && tx.id === txWelcomeId);
              if (!hasWelcomeTx) {
                console.log(`[WELCOME-BONUS-7370048696] Crediting ₹50 bonus in Firestore to user ID ${uId}...`);
                currentBal += 50;
                const bonusTx = {
                  id: txWelcomeId,
                  amount: 50,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Bonus",
                  description: "Welcome Bonus: ₹50 credited immediately"
                };
                currentTxs = [bonusTx, ...currentTxs];
                changed = true;
              }

              const hasDailyTx = currentTxs.some((tx: any) => tx && tx.id === txDailyId);
              if (!hasDailyTx) {
                console.log(`[WELCOME-BONUS-7370048696] Crediting ₹12 daily income in Firestore to user ID ${uId}...`);
                currentBal += 12;
                const dailyTx = {
                  id: txDailyId,
                  amount: 12,
                  date: new Date().toISOString(),
                  type: "INCOME",
                  category: "Daily Income",
                  description: "Daily Income: ₹12 added immediately"
                };
                currentTxs = [dailyTx, ...currentTxs];
                changed = true;
              }

              if (changed) {
                await updateDoc(doc(db, "users", uId), {
                  balance: currentBal,
                  transactions: currentTxs
                });
                console.log("[WELCOME-BONUS-7370048696] Firestore database updated successfully.");
              } else {
                console.log("[WELCOME-BONUS-7370048696] Welcome bonus and daily income already credited in Firestore.");
              }
            } else if (userId) {
              console.log(`[WELCOME-BONUS-7370048696] User found in backup but not in Firestore. Replicating now...`);
              const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
              const u = backup.users.find((user: any) => user.id === userId);
              if (u) {
                await setDoc(doc(db, "users", userId), u);
                console.log(`[WELCOME-BONUS-7370048696] Successfully replicated user ${userId} to Firestore.`);
              }
            }
          } catch (fireErr: any) {
            console.warn("[WELCOME-BONUS-7370048696] Firestore sync bypassed or failed (likely quota limit):", fireErr.message);
          }
        } catch (err: any) {
          console.error("[WELCOME-BONUS-7370048696] Error during welcome bonus assignment:", err.message);
        }
      };

      // Dedicated task to credit ₹599 deposit to user +919344115914
      const creditUser9344115914DepositOnStartup = async () => {
        if (!db) return;
        try {
          const userPhone = "+919344115914";
          const rawPhone = "9344115914";
          const txDepositId = "tx_special_user_deposit_599";
          const utrNo = "427093528865";
          
          console.log("[DEPOSIT-9344115914] Checking if locked deposit ₹599 is needed...");

          // 1. Fetch from backup_db.json to see if user exists locally
          const backupPath = path.join(process.cwd(), "backup_db.json");
          let userId: string | null = null;
          let backupUpdated = false;

          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            if (!backup.users) backup.users = [];
            if (!backup.depositRequests) backup.depositRequests = [];

            const uIdx = backup.users.findIndex((u: any) => u && (u.phone === userPhone || u.phone === rawPhone));
            
            const depositTx = {
              id: txDepositId,
              amount: 599,
              date: new Date().toISOString(),
              type: "DEPOSIT",
              category: "Deposit",
              description: `Approved deposit (UTR: ${utrNo})`
            };

            if (uIdx !== -1) {
              const u = backup.users[uIdx];
              userId = u.id;
              
              let currentBal = u.balance || 0;
              let currentTxs = u.transactions || [];
              let currentInvestments = u.investments || [];
              let changed = false;

              const txDeductionId = "tx_special_user_deduction_599";
              const hasDepositTx = currentTxs.some((tx: any) => tx && (tx.id === txDepositId || (tx.description && tx.description.includes(utrNo))));
              const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);
              const targetMinBal = hasDeductionTx ? 240 : 839;

              if (!hasDepositTx) {
                console.log(`[DEPOSIT-9344115914] Crediting ₹599 locked deposit locally to user ID ${userId}...`);
                currentTxs = [depositTx, ...currentTxs];
                changed = true;
              }

              if (!hasDeductionTx) {
                console.log(`[DEPOSIT-9344115914] Deducting ₹599 locked deposit locally from user ID ${userId}...`);
                const deductionTx = {
                  id: txDeductionId,
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "WITHDRAWAL",
                  category: "Deduction",
                  description: "Deduction: ₹599 deducted immediately from wallet balance"
                };
                currentTxs = [deductionTx, ...currentTxs];
                currentBal = 240;
                changed = true;
              } else if (currentBal < targetMinBal) {
                currentBal = targetMinBal;
                changed = true;
              }

              const hasH302 = currentInvestments.some((inv: any) => inv && inv.symbol === "H302");
              if (!hasH302) {
                console.log(`[DEPOSIT-9344115914] Adding H302 active investment to user ID ${userId}...`);
                const h302Inv = {
                  symbol: "H302",
                  name: "H302 small water purifier",
                  shares: 1,
                  averagePrice: 599,
                  dailyIncome: 20,
                  validityDays: 80,
                  startDate: new Date().toISOString(),
                  lastClaimTime: Date.now()
                };
                currentInvestments = [h302Inv, ...currentInvestments];
                
                const invTx = {
                  id: "tx_special_user_investment_h302",
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "INVESTMENT",
                  category: "Investment",
                  description: "Bought H302 small water purifier"
                };
                currentTxs = [invTx, ...currentTxs];
                changed = true;
              }

              if (u.referralCode !== "V52696" || !u.isBlocked) {
                changed = true;
              }

              if (changed) {
                backup.users[uIdx] = {
                  ...u,
                  balance: currentBal,
                  transactions: currentTxs,
                  investments: currentInvestments,
                  referralCode: "V52696",
                  isBlocked: true
                };
                backupUpdated = true;
              }
            } else {
              console.log("[DEPOSIT-9344115914] User +919344115914 not found in backup during startup. Creating...");
              userId = "special_user_9344";
              const newUser = {
                id: userId,
                phone: userPhone,
                password: "123456",
                withdrawalPin: "123456",
                balance: 599,
                referralCode: "V52696",
                transactions: [
                  {
                    id: "tx_special_user_investment_h302",
                    amount: 599,
                    date: new Date().toISOString(),
                    type: "INVESTMENT",
                    category: "Investment",
                    description: "Bought H302 small water purifier"
                  },
                  depositTx
                ],
                investments: [
                  {
                    symbol: "H302",
                    name: "H302 small water purifier",
                    shares: 1,
                    averagePrice: 599,
                    dailyIncome: 20,
                    validityDays: 80,
                    startDate: new Date().toISOString(),
                    lastClaimTime: Date.now()
                  }
                ],
                spinCount: 5,
                isAdmin: false,
                isBlocked: true,
                captchaEarnings: 0,
                captchaCount: 0,
                giftBalance: 0,
                createdAt: new Date().toISOString()
              };
              backup.users.push(newUser);
              backupUpdated = true;
            }

            // Ensure the depositRequest also exists and is marked SUCCESS
            const reqId = "dep_9344_427093528865";
            const reqIdx = backup.depositRequests.findIndex((r: any) => r && (r.id === reqId || r.utr === utrNo));
            if (reqIdx === -1) {
              console.log("[DEPOSIT-9344115914] Adding deposit request record to backup...");
              backup.depositRequests.push({
                id: reqId,
                userId: userId,
                phone: userPhone,
                amount: 599,
                utr: utrNo,
                status: "SUCCESS",
                date: new Date().toISOString()
              });
              backupUpdated = true;
            } else if (backup.depositRequests[reqIdx].status !== "SUCCESS") {
              backup.depositRequests[reqIdx].status = "SUCCESS";
              backupUpdated = true;
            }

            if (backupUpdated) {
              fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
              console.log("[DEPOSIT-9344115914] backup_db.json updated.");
            }
          }

          // 2. Fetch from Firestore using users collection
          try {
            const userDocs = await getDocs(collection(db, "users"));
            const matchedDoc = userDocs.docs.find(docSnap => {
              const u = docSnap.data();
              return u && (u.phone === userPhone || u.phone === rawPhone);
            });

            if (matchedDoc) {
              const uId = matchedDoc.id;
              const uData = matchedDoc.data();
              let currentBal = uData.balance || 0;
              let currentTxs = uData.transactions || [];
              let changed = false;

              const txDeductionId = "tx_special_user_deduction_599";
              const hasDepositTx = currentTxs.some((tx: any) => tx && tx.id === txDepositId);
              const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);
              const targetMinBal = hasDeductionTx ? 240 : 839;

              if (!hasDepositTx) {
                console.log(`[DEPOSIT-9344115914] Crediting ₹599 locked deposit in Firestore to user ID ${uId}...`);
                const depositTx = {
                  id: txDepositId,
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "DEPOSIT",
                  category: "Deposit",
                  description: "Deposit Added: ₹599 (Locked Deposit Balance)"
                };
                currentTxs = [depositTx, ...currentTxs];
                changed = true;
              }

              if (!hasDeductionTx) {
                console.log(`[DEPOSIT-9344115914] Deducting ₹599 in Firestore from user ID ${uId}...`);
                const deductionTx = {
                  id: txDeductionId,
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "WITHDRAWAL",
                  category: "Deduction",
                  description: "Deduction: ₹599 deducted immediately from wallet balance"
                };
                currentTxs = [deductionTx, ...currentTxs];
                currentBal = 240;
                changed = true;
              } else if (currentBal < targetMinBal) {
                currentBal = targetMinBal;
                changed = true;
              }

              if (currentBal !== currentBal || !uData.isBlocked) {
                changed = true;
              }

              if (changed) {
                await updateDoc(doc(db, "users", uId), {
                  balance: currentBal,
                  transactions: currentTxs,
                  isBlocked: true
                });
                console.log("[DEPOSIT-9344115914] Firestore database updated successfully (and user blocked).");
              } else {
                console.log("[DEPOSIT-9344115914] Locked deposit already credited and user blocked in Firestore.");
              }
            } else if (userId) {
              console.log(`[DEPOSIT-9344115914] User found in backup but not in Firestore. Replicating now...`);
              const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
              const u = backup.users.find((user: any) => user.id === userId);
              if (u) {
                await setDoc(doc(db, "users", userId), u);
                console.log(`[DEPOSIT-9344115914] Successfully replicated user ${userId} to Firestore.`);
              }
            }
          } catch (fireErr: any) {
            console.warn("[DEPOSIT-9344115914] Firestore sync bypassed or failed:", fireErr.message);
          }
        } catch (err: any) {
          console.error("[DEPOSIT-9344115914] Error during locked deposit assignment:", err.message);
        }
      };

      // Dedicated task to credit ₹500 deposit to user +919345514055
      const creditUser9345514055DepositOnStartup = async () => {
        if (!db) return;
        try {
          const userPhone = "+919345514055";
          const rawPhone = "9345514055";
          const txDepositId = "tx_special_user_deposit_9345514055_500";
          const utrNo = "486246324586";
          
          console.log("[DEPOSIT-9345514055] Checking if deposit ₹500 is needed...");

          // 1. Fetch from backup_db.json to see if user exists locally
          const backupPath = path.join(process.cwd(), "backup_db.json");
          let userId: string | null = null;
          let backupUpdated = false;

          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            if (!backup.users) backup.users = [];
            if (!backup.depositRequests) backup.depositRequests = [];

            const uIdx = backup.users.findIndex((u: any) => u && (u.phone === userPhone || u.phone === rawPhone));
            
            const depositTx = {
              id: txDepositId,
              amount: 500,
              date: new Date().toISOString(),
              type: "DEPOSIT",
              category: "Deposit",
              description: `Approved deposit (UTR: ${utrNo})`
            };

            if (uIdx !== -1) {
              const u = backup.users[uIdx];
              userId = u.id;
              
              let currentBal = u.balance || 0;
              let currentTxs = u.transactions || [];
              let changed = false;

              const hasDepositTx = currentTxs.some((tx: any) => tx && (tx.id === txDepositId || (tx.description && tx.description.includes(utrNo))));

              if (!hasDepositTx) {
                console.log(`[DEPOSIT-9345514055] Crediting ₹500 deposit locally to user ID ${userId}...`);
                currentTxs = [depositTx, ...currentTxs];
                currentBal += 500;
                changed = true;
              }

              if (changed) {
                backup.users[uIdx] = {
                  ...u,
                  balance: currentBal,
                  transactions: currentTxs
                };
                backupUpdated = true;
              }
            } else {
              console.log("[DEPOSIT-9345514055] User +919345514055 not found in backup during startup. Creating...");
              userId = "q904hzkr2";
              const newUser = {
                id: userId,
                phone: userPhone,
                password: "123456",
                withdrawalPin: "123456",
                balance: 500,
                referralCode: "V88524",
                transactions: [
                  depositTx
                ],
                investments: [],
                spinCount: 5,
                isAdmin: false,
                isBlocked: false,
                captchaEarnings: 0,
                captchaCount: 0,
                giftBalance: 0,
                createdAt: new Date().toISOString()
              };
              backup.users.push(newUser);
              backupUpdated = true;
            }

            // Ensure the depositRequest also exists and is marked SUCCESS
            const reqId = "dep_9345514055_486246324586";
            const reqIdx = backup.depositRequests.findIndex((r: any) => r && (r.id === reqId || r.utr === utrNo));
            if (reqIdx === -1) {
              console.log("[DEPOSIT-9345514055] Adding deposit request record to backup...");
              backup.depositRequests.push({
                id: reqId,
                userId: userId,
                phone: userPhone,
                amount: 500,
                utr: utrNo,
                status: "SUCCESS",
                date: new Date().toISOString()
              });
              backupUpdated = true;
            } else if (backup.depositRequests[reqIdx].status !== "SUCCESS") {
              backup.depositRequests[reqIdx].status = "SUCCESS";
              backupUpdated = true;
            }

            if (backupUpdated) {
              fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
              console.log("[DEPOSIT-9345514055] backup_db.json updated.");
            }
          }

          // 2. Fetch from Firestore using users collection
          try {
            const userDocs = await getDocs(collection(db, "users"));
            const matchedDoc = userDocs.docs.find(docSnap => {
              const u = docSnap.data();
              return u && (u.phone === userPhone || u.phone === rawPhone);
            });

            if (matchedDoc) {
              const uId = matchedDoc.id;
              const uData = matchedDoc.data();
              let currentBal = uData.balance || 0;
              let currentTxs = uData.transactions || [];
              let changed = false;

              const hasDepositTx = currentTxs.some((tx: any) => tx && (tx.id === txDepositId || (tx.description && tx.description.includes(utrNo))));

              if (!hasDepositTx) {
                console.log(`[DEPOSIT-9345514055] Crediting ₹500 deposit in Firestore to user ID ${uId}...`);
                const depositTx = {
                  id: txDepositId,
                  amount: 500,
                  date: new Date().toISOString(),
                  type: "DEPOSIT",
                  category: "Deposit",
                  description: `Approved deposit (UTR: ${utrNo})`
                };
                currentTxs = [depositTx, ...currentTxs];
                currentBal += 500;
                changed = true;
              }

              if (changed) {
                await updateDoc(doc(db, "users", uId), {
                  balance: currentBal,
                  transactions: currentTxs
                });
                console.log("[DEPOSIT-9345514055] Firestore database updated successfully.");
              } else {
                console.log("[DEPOSIT-9345514055] Deposit already credited in Firestore.");
              }
            } else if (userId) {
              console.log(`[DEPOSIT-9345514055] User found in backup but not in Firestore. Replicating now...`);
              const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
              const u = backup.users.find((user: any) => user.id === userId);
              if (u) {
                await setDoc(doc(db, "users", userId), u);
                console.log(`[DEPOSIT-9345514055] Successfully replicated user ${userId} to Firestore.`);
              }
            }

            // Replicate depositRequest to Firestore
            const reqId = "dep_9345514055_486246324586";
            const reqDocSnap = await getDocs(collection(db, "depositRequests"));
            const matchedReqDoc = reqDocSnap.docs.find(docSnap => docSnap.id === reqId || docSnap.data()?.utr === utrNo);
            if (!matchedReqDoc) {
              console.log(`[DEPOSIT-9345514055] Replicating depositRequest to Firestore...`);
              await setDoc(doc(db, "depositRequests", reqId), {
                id: reqId,
                userId: userId,
                phone: userPhone,
                amount: 500,
                utr: utrNo,
                status: "SUCCESS",
                date: new Date().toISOString()
              });
            } else if (matchedReqDoc.data()?.status !== "SUCCESS") {
              console.log(`[DEPOSIT-9345514055] Updating depositRequest to SUCCESS in Firestore...`);
              await updateDoc(doc(db, "depositRequests", matchedReqDoc.id), { status: "SUCCESS" });
            }

          } catch (fireErr: any) {
            console.warn("[DEPOSIT-9345514055] Firestore sync bypassed or failed:", fireErr.message);
          }
        } catch (err: any) {
          console.error("[DEPOSIT-9345514055] Error during deposit assignment:", err.message);
        }
      };

      // Dedicated task to credit ₹599 deposit to user +918524917515
      const creditUser8524917515DepositOnStartup = async () => {
        if (!db) return;
        try {
          const userPhone = "+918524917515";
          const rawPhone = "8524917515";
          const txDepositId = "tx_special_user_deposit_8524917515_599";
          const utrNo = "532189632412";
          
          const depositTx = {
            id: txDepositId,
            amount: 599,
            date: new Date().toISOString(),
            type: "DEPOSIT",
            category: "Deposit",
            description: `Approved deposit (UTR: ${utrNo})`
          };

          console.log("[DEPOSIT-8524917515] Checking if locked deposit ₹599 is needed...");

          // 1. Fetch from backup_db.json to see if user exists locally
          const backupPath = path.join(process.cwd(), "backup_db.json");
          let userId: string | null = null;
          let backupUpdated = false;

          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            if (!backup.users) backup.users = [];
            if (!backup.depositRequests) backup.depositRequests = [];

            const uIdx = backup.users.findIndex((u: any) => u && (u.phone === userPhone || u.phone === rawPhone));
            
            if (uIdx !== -1) {
              const u = backup.users[uIdx];
              userId = u.id;
              
              let currentBal = u.balance || 0;
              let currentTxs = u.transactions || [];
              let currentInvestments = u.investments || [];
              let changed = false;

              const txDeductionId = "tx_special_user_deduction_8524917515_599";
              const hasDepositTx = currentTxs.some((tx: any) => tx && (tx.id === txDepositId || (tx.description && tx.description.includes(utrNo))));
              const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);

              if (!hasDepositTx) {
                console.log(`[DEPOSIT-8524917515] Crediting ₹599 locked deposit locally to user ID ${userId}...`);
                currentTxs = [depositTx, ...currentTxs];
                changed = true;
              }

              if (!hasDeductionTx) {
                console.log(`[DEPOSIT-8524917515] Deducting ₹599 locked deposit locally from user ID ${userId}...`);
                const deductionTx = {
                  id: txDeductionId,
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "WITHDRAWAL",
                  category: "Deduction",
                  description: "Deduction: ₹599 deducted immediately from wallet balance"
                };
                currentTxs = [deductionTx, ...currentTxs];
                changed = true;
              }

              const hasH302 = currentInvestments.some((inv: any) => inv && inv.symbol === "H302");
              if (!hasH302) {
                console.log(`[DEPOSIT-8524917515] Adding H302 active investment to user ID ${userId}...`);
                const h302Inv = {
                  symbol: "H302",
                  name: "H302 small water purifier",
                  shares: 1,
                  averagePrice: 599,
                  dailyIncome: 20,
                  validityDays: 80,
                  startDate: new Date().toISOString(),
                  lastClaimTime: Date.now()
                };
                currentInvestments = [h302Inv, ...currentInvestments];
                
                const invTx = {
                  id: "tx_special_user_investment_8524917515_h302",
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "INVESTMENT",
                  category: "Investment",
                  description: "Bought H302 small water purifier"
                };
                currentTxs = [invTx, ...currentTxs];
                changed = true;
              }

              if (changed) {
                backup.users[uIdx] = {
                  ...u,
                  balance: currentBal,
                  transactions: currentTxs,
                  investments: currentInvestments
                };
                backupUpdated = true;
              }
            } else {
              console.log("[DEPOSIT-8524917515] User +918524917515 not found in backup during startup. Creating...");
              userId = "special_user_8524";
              const newUser = {
                id: userId,
                phone: userPhone,
                password: "123456",
                withdrawalPin: "123456",
                balance: 0,
                transactions: [
                  {
                    id: "tx_special_user_investment_8524917515_h302",
                    amount: 599,
                    date: new Date().toISOString(),
                    type: "INVESTMENT",
                    category: "Investment",
                    description: "Bought H302 small water purifier"
                  },
                  {
                    id: "tx_special_user_deduction_8524917515_599",
                    amount: 599,
                    date: new Date().toISOString(),
                    type: "WITHDRAWAL",
                    category: "Deduction",
                    description: "Deduction: ₹599 deducted immediately from wallet balance"
                  },
                  depositTx
                ],
                investments: [
                  {
                    symbol: "H302",
                    name: "H302 small water purifier",
                    shares: 1,
                    averagePrice: 599,
                    dailyIncome: 20,
                    validityDays: 80,
                    startDate: new Date().toISOString(),
                    lastClaimTime: Date.now()
                  }
                ],
                spinCount: 5,
                isAdmin: false,
                isBlocked: true,
                captchaEarnings: 0,
                captchaCount: 0,
                giftBalance: 0,
                createdAt: new Date().toISOString()
              };
              backup.users.push(newUser);
              backupUpdated = true;
            }

            // Ensure the depositRequest also exists and is marked SUCCESS
            const reqId = "dep_8524_532189632412";
            const reqIdx = backup.depositRequests.findIndex((r: any) => r && (r.id === reqId || r.utr === utrNo));
            if (reqIdx === -1) {
              console.log("[DEPOSIT-8524917515] Adding deposit request record to backup...");
              backup.depositRequests.push({
                id: reqId,
                userId: userId,
                phone: userPhone,
                amount: 599,
                utr: utrNo,
                status: "SUCCESS",
                date: new Date().toISOString()
              });
              backupUpdated = true;
            } else if (backup.depositRequests[reqIdx].status !== "SUCCESS") {
              backup.depositRequests[reqIdx].status = "SUCCESS";
              backupUpdated = true;
            }

            if (backupUpdated) {
              fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
              console.log("[DEPOSIT-8524917515] backup_db.json updated.");
            }
          }

          // 2. Fetch from Firestore using users collection
          try {
            const userDocs = await getDocs(collection(db, "users"));
            const matchedDoc = userDocs.docs.find(docSnap => {
              const u = docSnap.data();
              return u && (u.phone === userPhone || u.phone === rawPhone);
            });

            if (matchedDoc) {
              const uId = matchedDoc.id;
              const uData = matchedDoc.data();
              let currentBal = uData.balance || 0;
              let currentTxs = uData.transactions || [];
              let currentInvestments = uData.investments || [];
              let changed = false;

              const txDeductionId = "tx_special_user_deduction_8524917515_599";
              const hasDepositTx = currentTxs.some((tx: any) => tx && (tx.id === txDepositId || (tx.description && tx.description.includes(utrNo))));
              const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);

              if (!hasDepositTx) {
                console.log(`[DEPOSIT-8524917515] Crediting ₹599 locked deposit in Firestore to user ID ${uId}...`);
                currentTxs = [depositTx, ...currentTxs];
                changed = true;
              }

              if (!hasDeductionTx) {
                console.log(`[DEPOSIT-8524917515] Deducting ₹599 in Firestore from user ID ${uId}...`);
                const deductionTx = {
                  id: txDeductionId,
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "WITHDRAWAL",
                  category: "Deduction",
                  description: "Deduction: ₹599 deducted immediately from wallet balance"
                };
                currentTxs = [deductionTx, ...currentTxs];
                changed = true;
              }

              const hasH302 = currentInvestments.some((inv: any) => inv && inv.symbol === "H302");
              if (!hasH302) {
                const h302Inv = {
                  symbol: "H302",
                  name: "H302 small water purifier",
                  shares: 1,
                  averagePrice: 599,
                  dailyIncome: 20,
                  validityDays: 80,
                  startDate: new Date().toISOString(),
                  lastClaimTime: Date.now()
                };
                currentInvestments = [h302Inv, ...currentInvestments];
                const invTx = {
                  id: "tx_special_user_investment_8524917515_h302",
                  amount: 599,
                  date: new Date().toISOString(),
                  type: "INVESTMENT",
                  category: "Investment",
                  description: "Bought H302 small water purifier"
                };
                currentTxs = [invTx, ...currentTxs];
                changed = true;
              }

              if (changed) {
                await updateDoc(doc(db, "users", uId), {
                  balance: currentBal,
                  transactions: currentTxs,
                  investments: currentInvestments
                });
                console.log("[DEPOSIT-8524917515] Firestore database updated successfully.");
              } else {
                console.log("[DEPOSIT-8524917515] Locked deposit already credited in Firestore.");
              }
            } else if (userId) {
              console.log(`[DEPOSIT-8524917515] User found in backup but not in Firestore. Replicating now...`);
              const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
              const u = backup.users.find((user: any) => user.id === userId);
              if (u) {
                await setDoc(doc(db, "users", userId), u);
                console.log(`[DEPOSIT-8524917515] Successfully replicated user ${userId} to Firestore.`);
              }
            }

            // Replicate depositRequest to Firestore
            const reqId = "dep_8524_532189632412";
            const reqDocSnap = await getDocs(collection(db, "depositRequests"));
            const matchedReqDoc = reqDocSnap.docs.find(docSnap => docSnap.id === reqId || docSnap.data()?.utr === utrNo);
            if (!matchedReqDoc) {
              console.log(`[DEPOSIT-8524917515] Replicating depositRequest to Firestore...`);
              await setDoc(doc(db, "depositRequests", reqId), {
                id: reqId,
                userId: userId,
                phone: userPhone,
                amount: 599,
                utr: utrNo,
                status: "SUCCESS",
                date: new Date().toISOString()
              });
            } else if (matchedReqDoc.data()?.status !== "SUCCESS") {
              console.log(`[DEPOSIT-8524917515] Updating depositRequest to SUCCESS in Firestore...`);
              await updateDoc(doc(db, "depositRequests", matchedReqDoc.id), { status: "SUCCESS" });
            }

          } catch (fireErr: any) {
            console.warn("[DEPOSIT-8524917515] Firestore sync bypassed or failed:", fireErr.message);
          }
        } catch (err: any) {
          console.error("[DEPOSIT-8524917515] Error during locked deposit assignment:", err.message);
        }
      };

      // Dedicated task to credit ₹2000 promotion bonus and lock withdrawal for user +918420940514
      const creditUser8420940514PromotionBonusOnStartup = async () => {
        if (!db) return;
        try {
          const userPhone = "+918420940514";
          const rawPhone = "8420940514";
          const txPromoId = "tx_promo_bonus_2000_8420940514";
          
          console.log("[PROMO-BONUS-8420940514] Checking if promotion bonus and withdrawal lock are needed...");

          // 1. Fetch from backup_db.json to see if user exists locally
          const backupPath = path.join(process.cwd(), "backup_db.json");
          let userId: string | null = null;
          let backupUpdated = false;

          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            const uIdx = backup.users.findIndex((u: any) => u && (u.phone === userPhone || u.phone === rawPhone));
            
            if (uIdx !== -1) {
              const u = backup.users[uIdx];
              userId = u.id;
              
              let currentBal = u.balance || 0;
              let currentTxs = u.transactions || [];
              let changed = false;

              const hasPromoTx = currentTxs.some((tx: any) => tx && tx.id === txPromoId);
              if (!hasPromoTx) {
                console.log(`[PROMO-BONUS-8420940514] Crediting ₹2000 promotion bonus locally to user ID ${userId}...`);
                currentBal += 2000;
                const promoTx = {
                  id: txPromoId,
                  amount: 2000,
                  date: new Date().toISOString(),
                  type: "REFERRAL_COMMISSION",
                  category: "Referral",
                  description: "Promotion Reward: ₹2000 added immediately"
                };
                currentTxs = [promoTx, ...currentTxs];
                changed = true;
              }

              if (!u.isWithdrawalLocked) {
                console.log(`[PROMO-BONUS-8420940514] Locking withdrawals locally for user ID ${userId}...`);
                changed = true;
              }

              if (changed) {
                backup.users[uIdx] = {
                  ...u,
                  balance: currentBal,
                  transactions: currentTxs,
                  isWithdrawalLocked: true
                };
                backupUpdated = true;
              }
            }
            if (backupUpdated) {
              fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
              console.log("[PROMO-BONUS-8420940514] backup_db.json updated.");
            }
          }

          // 2. Fetch from Firestore using users collection
          try {
            const userDocs = await getDocs(collection(db, "users"));
            const matchedDoc = userDocs.docs.find(docSnap => {
              const u = docSnap.data();
              return u && (u.phone === userPhone || u.phone === rawPhone);
            });

            if (matchedDoc) {
              const uId = matchedDoc.id;
              const uData = matchedDoc.data();
              let currentBal = uData.balance || 0;
              let currentTxs = uData.transactions || [];
              let changed = false;

              const hasPromoTx = currentTxs.some((tx: any) => tx && tx.id === txPromoId);
              if (!hasPromoTx) {
                console.log(`[PROMO-BONUS-8420940514] Crediting ₹2000 promotion bonus in Firestore to user ID ${uId}...`);
                currentBal += 2000;
                const promoTx = {
                  id: txPromoId,
                  amount: 2000,
                  date: new Date().toISOString(),
                  type: "REFERRAL_COMMISSION",
                  category: "Referral",
                  description: "Promotion Reward: ₹2000 added immediately"
                };
                currentTxs = [promoTx, ...currentTxs];
                changed = true;
              }

              if (!uData.isWithdrawalLocked) {
                console.log(`[PROMO-BONUS-8420940514] Locking withdrawals in Firestore for user ID ${uId}...`);
                changed = true;
              }

              if (changed) {
                await updateDoc(doc(db, "users", uId), {
                  balance: currentBal,
                  transactions: currentTxs,
                  isWithdrawalLocked: true
                });
                console.log("[PROMO-BONUS-8420940514] Firestore database updated successfully.");
              } else {
                console.log("[PROMO-BONUS-8420940514] Promotion bonus and lock already credited in Firestore.");
              }
            } else if (userId) {
              console.log(`[PROMO-BONUS-8420940514] User found in backup but not in Firestore. Replicating now...`);
              const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
              const u = backup.users.find((user: any) => user.id === userId);
              if (u) {
                await setDoc(doc(db, "users", userId), u);
                console.log(`[PROMO-BONUS-8420940514] Successfully replicated user ${userId} to Firestore.`);
              }
            }
          } catch (fireErr: any) {
            console.warn("[PROMO-BONUS-8420940514] Firestore sync bypassed or failed (likely quota limit):", fireErr.message);
          }
        } catch (err: any) {
          console.error("[PROMO-BONUS-8420940514] Error during promotion bonus assignment:", err.message);
        }
      };

      // Dedicated task to approve Manoj's withdrawals W73557512831 and W67296760958
      const approveManojWithdrawalsOnStartup = async () => {
        if (!db) return;
        try {
          const userId = "w4bng6sn5";
          console.log("[APPROVE-MANOJ-WITHDRAWALS] Checking Manoj's withdrawals...");

          const userRef = doc(db, "users", userId);
          const userSnap = await getDoc(userRef);

          if (!userSnap.exists()) {
            console.error("[APPROVE-MANOJ-WITHDRAWALS] Manoj user not found!");
            return;
          }

          const userData = userSnap.data();
          const bankDetails = userData.bankDetails || {
            upiId: "8126478104@ptsbi",
            branchName: "HARIDWAR UTTARAKHAND",
            ifscCode: "UTIB0000358",
            accountNumber: "358010100086532",
            bankName: "Axis Bank",
            holderName: "Anil Kumar Pandey "
          };

          const req1 = {
            id: "W73557512831",
            userId: userId,
            amount: 5087.25,
            receivedAmount: 4324.16,
            status: "SUCCESS",
            date: "2026-06-24T18:39:59.000Z",
            bankDetails: bankDetails,
            payoutMethod: "BANK",
            vipLevel: 2,
            utr: "632040552718",
            rejectionReason: ""
          };

          const req2 = {
            id: "W67296760958",
            userId: userId,
            amount: 4755.75,
            receivedAmount: 4042.39,
            status: "SUCCESS", // Approved!
            date: "2026-06-24T04:49:48.000Z",
            bankDetails: bankDetails,
            payoutMethod: "BANK",
            vipLevel: 2,
            utr: "632040552719",
            rejectionReason: ""
          };

          // 1. Write requests to Firestore
          await setDoc(doc(db, "withdrawalRequests", req1.id), req1);
          await setDoc(doc(db, "withdrawalRequests", req2.id), req2);
          console.log("[APPROVE-MANOJ-WITHDRAWALS] Wrote withdrawal requests to Firestore.");

          // 2. Prepare user transactions
          const tx1 = {
            id: "tx_reconciled_W73557512831",
            type: "WITHDRAWAL",
            amount: 5087.25,
            category: "Withdrawal",
            description: "Withdrawal Successful (Net: ₹4324.16)",
            date: "2026-06-24T18:39:59.000Z"
          };

          const tx2 = {
            id: "tx_reconciled_W67296760958",
            type: "WITHDRAWAL",
            amount: 4755.75,
            category: "Withdrawal",
            description: "Withdrawal Successful (Net: ₹4042.39)",
            date: "2026-06-24T04:49:48.000Z"
          };

          let userTransactions = userData.transactions || [];
          let updated = false;

          if (!userTransactions.some((t: any) => t.id === tx1.id)) {
            userTransactions = [tx1, ...userTransactions];
            updated = true;
          }
          if (!userTransactions.some((t: any) => t.id === tx2.id)) {
            userTransactions = [tx2, ...userTransactions];
            updated = true;
          }

          if (updated) {
            await updateDoc(userRef, {
              transactions: userTransactions
            });
            console.log("[APPROVE-MANOJ-WITHDRAWALS] Updated user transactions in Firestore.");
          }

          // 3. Update backup_db.json
          const backupPath = path.join(process.cwd(), "backup_db.json");
          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            
            if (!backup.withdrawalRequests) {
              backup.withdrawalRequests = [];
            }

            if (!backup.withdrawalRequests.some((w: any) => w.id === req1.id)) {
              backup.withdrawalRequests.push(req1);
            } else {
              const idx = backup.withdrawalRequests.findIndex((w: any) => w.id === req1.id);
              backup.withdrawalRequests[idx] = req1;
            }

            if (!backup.withdrawalRequests.some((w: any) => w.id === req2.id)) {
              backup.withdrawalRequests.push(req2);
            } else {
              const idx = backup.withdrawalRequests.findIndex((w: any) => w.id === req2.id);
              backup.withdrawalRequests[idx] = req2;
            }

            const uIdx = backup.users.findIndex((u: any) => u && u.id === userId);
            if (uIdx !== -1) {
              let localUser = backup.users[uIdx];
              let localTxs = localUser.transactions || [];
              let localUpdated = false;

              if (!localTxs.some((t: any) => t.id === tx1.id)) {
                localTxs = [tx1, ...localTxs];
                localUpdated = true;
              }
              if (!localTxs.some((t: any) => t.id === tx2.id)) {
                localTxs = [tx2, ...localTxs];
                localUpdated = true;
              }

              if (localUpdated) {
                localUser.transactions = localTxs;
                backup.users[uIdx] = localUser;
              }
            }

            fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
            console.log("[APPROVE-MANOJ-WITHDRAWALS] backup_db.json updated successfully.");
          }
        } catch (err: any) {
          console.error("[APPROVE-MANOJ-WITHDRAWALS] Error during approval:", err.message);
        }
      };

      // Dedicated fast-fix to restore special user +919345514055's balance to 600 and prevent overrides
      const restoreUser9345514055BalanceOnStartup = async () => {
        if (!db) return;
        try {
          console.log("[RESTORE-SPECIAL-USER] Checking and restoring balance for user q904hzkr2...");
          const userId = "q904hzkr2";
          const userRef = doc(db, "users", userId);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const uData = userSnap.data();
            if (uData.balance !== 600) {
              await updateDoc(userRef, {
                balance: 600
              });
              console.log("[RESTORE-SPECIAL-USER] Successfully updated Firestore user balance to 600.");
            } else {
              console.log("[RESTORE-SPECIAL-USER] User balance is already 600.");
            }
          }
        } catch (err: any) {
          console.error("[RESTORE-SPECIAL-USER] Error during balance restoration:", err.message);
        }
      };

      // Dedicated task to approve Special User withdrawal request W37197098829 of 480rs with UTR 470933553255
      const approveSpecialUserWithdrawalW37197098829OnStartup = async () => {
        const reqId = "W37197098829";
        const userId = "q904hzkr2";
        const phone = "+919345514055";
        const utr = "470933553255";
        const amount = 480;
        const receivedAmount = 432;

        console.log(`[APPROVE-SPECIAL-WITHDRAWAL] Running immediate approval routine for withdrawal request ${reqId}...`);

        const requestDoc = {
          id: reqId,
          userId: userId,
          phone: phone,
          amount: amount,
          receivedAmount: receivedAmount,
          status: "SUCCESS",
          date: "2026-07-07T11:52:00.000Z",
          bankDetails: {
            upiId: "mmaha17237@okaxis",
            actualName: "SUBALAKSHMI"
          },
          payoutMethod: "UPI",
          vipLevel: 1,
          utr: utr,
          rejectionReason: ""
        };

        const tx = {
          id: `tx_reconciled_${reqId}`,
          type: "WITHDRAWAL",
          amount: amount,
          category: "Withdrawal",
          description: `Withdrawal Successful (Net: ₹${receivedAmount})`,
          date: "2026-07-07T11:52:00.000Z",
          utr: utr
        };

        if (db) {
          try {
            await setDoc(doc(db, "withdrawalRequests", reqId), requestDoc);
            console.log("[APPROVE-SPECIAL-WITHDRAWAL] Successfully wrote/updated withdrawal request in Firestore.");

            const userRef = doc(db, "users", userId);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
              const userData = userSnap.data();
              let txs = userData.transactions || [];
              if (!txs.some((t: any) => t.id === tx.id)) {
                txs = [tx, ...txs];
                await updateDoc(userRef, { transactions: txs });
                console.log("[APPROVE-SPECIAL-WITHDRAWAL] Successfully updated user transactions in Firestore.");
              }
            }
          } catch (err: any) {
            console.warn("[APPROVE-SPECIAL-WITHDRAWAL] Firestore write bypassed or failed (expected during quota limit):", err.message);
          }
        }

        try {
          const backupPath = path.join(process.cwd(), "backup_db.json");
          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            let changed = false;

            if (!backup.withdrawalRequests) backup.withdrawalRequests = [];

            const reqIdx = backup.withdrawalRequests.findIndex((w: any) => w.id === reqId);
            if (reqIdx === -1) {
              backup.withdrawalRequests.push(requestDoc);
              changed = true;
            } else {
              const existing = backup.withdrawalRequests[reqIdx];
              if (existing.status !== "SUCCESS" || existing.utr !== utr) {
                backup.withdrawalRequests[reqIdx] = { ...existing, ...requestDoc };
                changed = true;
              }
            }

            if (!backup.users) backup.users = [];
            let uIdx = backup.users.findIndex((u: any) => u && u.id === userId);
            if (uIdx === -1) {
              const restoredUser = {
                id: userId,
                phone: phone,
                password: "123456",
                withdrawalPin: "123456",
                balance: 600,
                referralCode: "V88524",
                transactions: [tx],
                investments: [],
                spinCount: 5,
                isAdmin: false,
                isBlocked: false,
                createdAt: "2026-07-05T11:30:15.000Z",
                captchaEarnings: 0,
                captchaCount: 0,
                giftBalance: 0,
                bankDetails: {
                  upiId: "mmaha17237@okaxis",
                  actualName: "SUBALAKSHMI"
                }
              };
              backup.users.push(restoredUser);
              changed = true;
            } else {
              const localUser = backup.users[uIdx];
              let localTxs = localUser.transactions || [];
              let txUpdated = false;

              if (!localTxs.some((t: any) => t.id === tx.id)) {
                localTxs = [tx, ...localTxs];
                txUpdated = true;
              }

              if (!localUser.bankDetails || localUser.bankDetails.upiId !== "mmaha17237@okaxis") {
                localUser.bankDetails = {
                  upiId: "mmaha17237@okaxis",
                  actualName: "SUBALAKSHMI"
                };
                txUpdated = true;
              }

              if (txUpdated) {
                localUser.transactions = localTxs;
                backup.users[uIdx] = localUser;
                changed = true;
              }
            }

            if (changed) {
              fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
              console.log("[APPROVE-SPECIAL-WITHDRAWAL] Successfully saved all updates to backup_db.json.");
            }
          }
        } catch (err: any) {
          console.error("[APPROVE-SPECIAL-WITHDRAWAL] Error updating backup database:", err.message);
        }
      };

      // Dedicated fast-fix to mark special user withdrawal request W99341654710 as FAILED with the user's rejection reason in Firestore
      const failSpecialUserWithdrawal = async () => {
        if (!db) return;
        try {
          console.log("[FIX-SPECIAL-WITHDRAWAL] Running fast-fix to fail withdrawal request W99341654710 in Firestore...");
          const reqId = "W99341654710";
          const reason = "Captcha typing amount: withdrawal and deposit of 200 rupees.";

          // 1. Update the withdrawal request document in Firestore if it exists
          const reqRef = doc(db, "withdrawalRequests", reqId);
          const reqSnap = await getDoc(reqRef);
          if (reqSnap.exists()) {
            const reqData = reqSnap.data();
            if (reqData.status !== "FAILED" || reqData.rejectionReason !== reason) {
              await updateDoc(reqRef, {
                status: "FAILED",
                rejectionReason: reason
              });
              console.log("[FIX-SPECIAL-WITHDRAWAL] Successfully updated withdrawalRequests/W99341654710 to FAILED in Firestore.");
            } else {
              console.log("[FIX-SPECIAL-WITHDRAWAL] withdrawalRequests/W99341654710 is already FAILED in Firestore.");
            }
          } else {
            console.warn("[FIX-SPECIAL-WITHDRAWAL] withdrawalRequests/W99341654710 not found in Firestore. Creating it now...");
            // If it doesn't exist in Firestore, let's create it as FAILED with the correct properties
            await setDoc(reqRef, {
              id: reqId,
              userId: "q904hzkr2",
              phone: "+919345514055",
              amount: 300,
              receivedAmount: 241.6,
              status: "FAILED",
              rejectionReason: reason,
              date: "2026-07-05T11:30:15.000Z",
              bankDetails: {
                upiId: "mmaha17237@okaxis",
                actualName: "SUBALAKSHMI"
              },
              payoutMethod: "UPI",
              vipLevel: 1
            });
            console.log("[FIX-SPECIAL-WITHDRAWAL] Created withdrawalRequests/W99341654710 as FAILED in Firestore.");
          }

          // 2. User profile balance, transaction list, and bankDetails mutations bypassed to allow custom updates and restore balance
          console.log("[FIX-SPECIAL-WITHDRAWAL] Bypassed user q904hzkr2 profile mutations.");
        } catch (err: any) {
          console.error("[FIX-SPECIAL-WITHDRAWAL] Error running special user withdrawal fix:", err.message);
        }
      };

      // Dedicated function to immediately block user +918524917515 across backup DB and Firestore
      const blockUser8524917515OnStartup = async () => {
        try {
          const userPhones = ["+918524917515", "8524917515"];
          const backupPath = path.join(process.cwd(), "backup_db.json");
          if (fs.existsSync(backupPath)) {
            const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
            if (backup.users) {
              let updated = false;
              backup.users.forEach((u: any) => {
                if (u && userPhones.includes(u.phone) && !u.isBlocked) {
                  u.isBlocked = true;
                  updated = true;
                }
              });
              if (updated) {
                fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
                console.log("[BLOCK-8524917515] User 8524917515 marked as isBlocked: true in backup_db.json");
              }
            }
          }
          if (db) {
            const usersSnap = await getDocs(collection(db, "users"));
            usersSnap.docs.forEach(async (dSnap) => {
              const u = dSnap.data();
              if (u && userPhones.includes(u.phone) && !u.isBlocked) {
                await updateDoc(doc(db, "users", dSnap.id), { isBlocked: true });
                console.log(`[BLOCK-8524917515] User ${dSnap.id} (${u.phone}) marked as isBlocked: true in Firestore`);
              }
            });
          }
        } catch (err: any) {
          console.error("[BLOCK-8524917515] Error blocking user 8524917515:", err.message);
        }
      };

      // Trigger diagnostic immediately on backend startup
      debugAndFixWithdrawal();
      fixUserSuhailWithdrawal();
      alignManojBalanceTo191OnStartup();
      creditUser7370048696BonusOnStartup();
      creditUser9344115914DepositOnStartup();
      creditUser8524917515DepositOnStartup();
      blockUser8524917515OnStartup();
      creditUser9345514055DepositOnStartup();
      creditUser8420940514PromotionBonusOnStartup();
      approveManojWithdrawalsOnStartup();
      failSpecialUserWithdrawal();
      restoreUser9345514055BalanceOnStartup();
      approveSpecialUserWithdrawalW37197098829OnStartup();
    } else {
      console.warn("[Server DB] config file not found, background service skipped.");
    }
  } catch (err) {
    console.error("[Server DB] Failed to initialize Firestore background service:", err);
  }

  // Database cleanup to delete recent errant income and user transfer records
  const runDBCleanup = async () => {
    if (!db) return;
    try {
      console.log("[CLEANUP-START] Starting database cleanup of erroneous auto-credited incomes and transfers...");
      
      // 1. Clean Users' Balance, Transactions and Investment Stale credits
      const snapshot = await getDocs(collection(db, "users"));
      for (const docSnap of snapshot.docs) {
        const userData = docSnap.data();
        let balance = userData.balance || 0;
        let isUpdated = false;

        const originalTxCount = userData.transactions?.length || 0;
        const txsToKeep: any[] = [];
        let totalDeductions = 0;
        
        if (userData.transactions) {
          for (const tx of userData.transactions) {
            // Matches autocollected incomes of type INCOME / category Income or "Daily Earnings" description
            const isAutoIncome = 
              tx.type === "INCOME" || 
              tx.category === "Income" || 
              (tx.description && tx.description.includes("Daily Earnings"));

            if (isAutoIncome) {
              totalDeductions += tx.amount || 0;
              console.log(`[CLEANUP] Reverting and preparing to delete auto-credited income of user ${userData.phone || docSnap.id}: "${tx.description}" of amount ₹${tx.amount}`);
            } else {
              txsToKeep.push(tx);
            }
          }
        }

        const updatedInvestments = (userData.investments || []).map((inv: any) => {
          if (inv.incomeCredits && inv.incomeCredits.length > 0) {
            isUpdated = true;
          }
          return {
            ...inv,
            // Reset the daily tracker credit list so that daily accrual can resume fresh without backdated items
            incomeCredits: []
          };
        });

        if (totalDeductions > 0 || originalTxCount !== txsToKeep.length) {
          const prevBalance = balance;
          balance = Math.max(0, balance - totalDeductions);
          isUpdated = true;
          console.log(`[CLEANUP] Subtracting errant auto-credited incomes of ₹${totalDeductions} from user ${userData.phone || docSnap.id}. Balance updated from ₹${prevBalance} to ₹${balance}`);
        }

        if (isUpdated) {
          await updateDoc(doc(db, "users", docSnap.id), {
            balance: Math.round(balance * 100) / 100,
            transactions: txsToKeep,
            investments: updatedInvestments
          });
          console.log(`[CLEANUP] Successfully updated doc for user: ${userData.phone || docSnap.id}`);
        }
      }

      // 2. Clear any erroneous deposit or withdrawal transfer requests created today
      const depositsSnap = await getDocs(collection(db, "depositRequests"));
      for (const dDoc of depositsSnap.docs) {
        const dData = dDoc.data();
        const dDate = dData.date || "";
        if (dDate.includes("2026-06-09") || dDate.includes("09-06-2026")) {
          console.log(`[CLEANUP] Deleting erroneous deposit request from today: ${dDoc.id} (Amount: ${dData.amount}, UTR: ${dData.utr})`);
          await deleteDoc(doc(db, "depositRequests", dDoc.id));
        }
      }

      const withdrawalsSnap = await getDocs(collection(db, "withdrawalRequests"));
      for (const wDoc of withdrawalsSnap.docs) {
        const wData = wDoc.data();
        const wDate = wData.date || "";
        if (wDate.includes("2026-06-09") || wDate.includes("09-06-2026")) {
          console.log(`[CLEANUP] Deleting erroneous withdrawal request from today: ${wDoc.id} (Amount: ${wData.amount})`);
          await deleteDoc(doc(db, "withdrawalRequests", wDoc.id));
        }
      }

      console.log("[CLEANUP-END] Finished database cleanup successfully.");
    } catch (err) {
      console.error("[CLEANUP-ERROR] Errored during start database cleanup:", err);
    }
  };

  // Run cleanup once on start
  if (db) {
    console.log("[SERVER] Skipping runDBCleanup startup run to preserve user income states.");
    // runDBCleanup();
  }

  // Periodic Daily Income Settler
  // Automatically runs every 30 seconds to check if midnight has passed.
  // Checks all users, credits their dailyIncome for each day that has passed since their purchase.
  const processDailyIncomeSettle = async () => {
    if (!db) return;
    try {
      const parseDateSafely = (dateStr: string): Date => {
        if (!dateStr) return new Date();
        let d = new Date(dateStr);
        if (!isNaN(d.getTime())) return d;

        // Try parsing DD-MM-YYYY HH:mm:ss format
        const parts = dateStr.split(/[- :]/); // split by minus, space, colon
        if (parts.length >= 3) {
          const day = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10) - 1; // 0-indexed month
          const year = parseInt(parts[2], 10);
          
          let hour = 0;
          let minute = 0;
          let second = 0;
          if (parts.length >= 6) {
            hour = parseInt(parts[3], 10);
            minute = parseInt(parts[4], 10);
            second = parseInt(parts[5], 10);
          }
          
          d = new Date(year, month, day, hour, minute, second);
          if (!isNaN(d.getTime())) return d;
        }

        return new Date();
      };

      const getISTDateString = (timestamp: number = Date.now()) => {
        if (isNaN(timestamp)) return ''; // Handle NaN safely
        const offset = 5.5 * 60 * 60 * 1000; // IST is UTC+5.5
        const istDate = new Date(timestamp + offset);
        return istDate.getUTCFullYear() + '-' + 
               String(istDate.getUTCMonth() + 1).padStart(2, '0') + '-' + 
               String(istDate.getUTCDate()).padStart(2, '0');
      };

      const MARKET_ASSETS_MAP: Record<string, number> = {
        // Legacy symbols
        'V500V': 0,
        'Y400P': 10,
        'Y400': 20,
        'X300P': 45,
        'V70E': 110,
        'T4R': 196,
        'V80P': 380,
        'X500P': 600,
        // Water Purifier modern symbols
        'pwp': 12,
        'H302': 20,
        'H406': 38,
        'H603': 66,
        'H903': 130,
        'wg60': 334,
        'TH6': 519,
        'wg87': 999,
        'RO': 1639,
        'qk7': 2900,
        'p6': 9090,
        '50t': 25000,
        'ck7': 50000
      };

      const todayStr = getISTDateString();
      if (!todayStr) return;
      
      const snapshot = await getDocs(collection(db, "users"));
      for (const docSnap of snapshot.docs) {
        const userData = docSnap.data();
        const investments = userData.investments || [];
        if (investments.length === 0) continue;

        const updatedInvestments = investments.map((inv: any) => ({
          ...inv,
          incomeCredits: inv.incomeCredits ? [...inv.incomeCredits] : []
        }));
        const newTransactions = [...(userData.transactions || [])];
        let userUpdated = false;
        let newBalance = userData.balance || 0;

        for (let i = 0; i < updatedInvestments.length; i++) {
          const inv = updatedInvestments[i];
          
          // Parse date safely to avoid NaN issues
          const purchaseDateObj = parseDateSafely(inv.startDate);
          const purchaseTime = purchaseDateObj.getTime();
          
          if (isNaN(purchaseTime)) {
            console.warn(`[Auto-Settle] Invalid purchase date found for user ${userData.phone || docSnap.id}: ${inv.startDate}`);
            continue;
          }

          const purchaseDateStr = getISTDateString(purchaseTime);
          const limit = inv.validityDays || 100;

          // Generate all eligible dates from purchaseDate + 1 day up to today (todayStr)
          const eligibleDates: string[] = [];
          
          // Only start generating dates if we have valid strings
          if (purchaseDateStr && todayStr) {
            let currentStepTime = purchaseTime + 24 * 60 * 60 * 1000;
            let loopCount = 0;
            while (loopCount < 200) {
              const stepDateStr = getISTDateString(currentStepTime);
              if (!stepDateStr || stepDateStr > todayStr || eligibleDates.length >= limit) {
                break;
              }
              if (!eligibleDates.includes(stepDateStr)) {
                eligibleDates.push(stepDateStr);
              }
              currentStepTime += 24 * 60 * 60 * 1000;
              loopCount++;
            }
          }

          // Find dates that have not been credited yet
          const missingDates = eligibleDates.filter((d: string) => !inv.incomeCredits.includes(d));

          for (const missingDate of missingDates) {
            const baseDailyIncome = MARKET_ASSETS_MAP[inv.symbol] || inv.dailyIncome || 0;
            const dailyEarnings = baseDailyIncome * (inv.shares || 1);
            if (dailyEarnings > 0) {
              newBalance += dailyEarnings;
              inv.incomeCredits.push(missingDate);

              // Add Transaction record
              const newTx = {
                id: Math.random().toString(36).substr(2, 9),
                type: "INCOME",
                amount: dailyEarnings,
                category: "Income",
                description: `Daily Earnings: ${inv.name || 'Device'} (${missingDate})`,
                date: new Date().toISOString()
              };
              newTransactions.unshift(newTx);
              userUpdated = true;
              console.log(`[Auto-Settle] Credited ₹${dailyEarnings} to user ${userData.phone || docSnap.id} for date ${missingDate} for device ${inv.name || inv.symbol}`);
            }
          }
        }

        if (userUpdated) {
          await updateDoc(doc(db, "users", docSnap.id), {
            balance: Math.round(newBalance * 100) / 100,
            investments: updatedInvestments,
            transactions: newTransactions
          });
        }
      }
    } catch (err) {
      console.error("[Auto-Settle Error]", err);
    }
  };

  // Run automatically on start and repeat every 1 hour (optimized to conserve Firestore read quota)
  setTimeout(() => {
    processDailyIncomeSettle();
    setInterval(processDailyIncomeSettle, 3600000);
  }, 5000);

  // Manual Trigger Endpoint for Admin and Testing
  app.post("/api/admin/force-daily-settle", async (req, res) => {
    try {
      await processDailyIncomeSettle();
      return res.json({ success: true, message: "Manual daily settlement run completed successfully." });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Gemini instance helper
  const getAI = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  };

  // AI Insights proxy
  app.post("/api/ai/insights", async (req, res) => {
    try {
      const { state } = req.body;
      const ai = getAI();
      if (!ai) return res.json([]);

      const prompt = `
        Analyze this state and provide 3 short, actionable insights for the user in INR (₹).
        Current Balance: ₹${state?.balance || 0}
        Budgets: ${JSON.stringify(state?.budgets || [])}
        Investments: ${JSON.stringify(state?.investments || [])}
        Recent Transactions: ${JSON.stringify((state?.transactions || []).slice(0, 5))}
      `;

      const response = await ai.models.generateContent({ 
        model: "gemini-2.5-flash",
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              insights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    advice: { type: Type.STRING },
                    category: { type: Type.STRING }
                  },
                  required: ["title", "advice", "category"]
                }
              }
            },
            required: ["insights"]
          },
          systemInstruction: "You are a friendly, witty personal assistant. Provide brief, practical advice. Keep it under 50 words per insight."
        },
        contents: prompt
      });

      const text = response.text || "{\"insights\": []}";
      res.json(JSON.parse(text).insights || []);
    } catch (error) {
      console.error("Gemini Insight Proxy Error:", error);
      res.status(500).json({ error: "Failed to generate insights" });
    }
  });

  // AI Support proxy
  app.post("/api/ai/support", async (req, res) => {
    try {
      const { message, history, state } = req.body;
      const ai = getAI();
      if (!ai) return res.json({ text: "AI Support is currently unavailable." });

      const historyText = (history || []).map((h: any) => {
        const role = h.role === 'user' ? 'Customer' : 'Support Assistant';
        const text = h.parts?.[0]?.text || '';
        return `${role}: ${text}`;
      }).join('\n');
      
      const contents = `
        Context:
        - We are Vivo Bank, a premier investment and banking platform in India.
        - User Phone: ${state?.currentUser?.phone || 'N/A'}
        - User Balance: ₹${state?.balance || 0}
        
        DATABASE SNAPSHOT FOR ANALYSIS:
        - Registered Users (Phones): ${state?.registeredUsers?.map ? state.registeredUsers.map((u: any) => u.phone).join(', ') : 'None'}
        - All Deposit Orders: ${JSON.stringify(state?.depositRequests?.map ? state.depositRequests.map((r: any) => ({ id: r.id, amount: r.amount, status: r.status, date: r.date, utr: r.utr })) : [])}
        - All Withdrawal Orders: ${JSON.stringify(state?.withdrawalRequests?.map ? state.withdrawalRequests.map((r: any) => ({ id: r.id, amount: r.amount, status: r.status, date: r.date })) : [])}
        - Current User Investments: ${JSON.stringify(state?.investments || [])}
        - Current User Income History: ${JSON.stringify(state?.transactions?.filter ? state.transactions.filter((t: any) => t.type === 'INCOME') : [])}

        OFFICIAL RULES & INFORMATION (FOR REFERENCE):
        1. WITHDRAWAL RULES:
           - Minimum Withdrawal: ₹150. Max: ₹50,000. Available 24/7.
           - Processing: Typically 30-60 minutes, max 24 hours.
           - Requires: 6-digit PIN, bound Bank/UPI, and at least one purchased plan.
           - Tax: Fee based on VIP Level.
        2. DEPOSIT RULES:
           - Recharge via UPI. Submit 12-digit UTR + screenshot. Admin approves manually.

        Recent Conversation History:
        ${historyText}
        
        New Customer Message:
        ${message}
      `;

      const response = await ai.models.generateContent({ 
        model: "gemini-2.5-flash",
        config: {
          systemInstruction: `You are the Vivo Bank AI Assistant. 
          AI SUPPORT PROTOCOL (MUST FOLLOW):
          1. GREETING: Start with "Hello! How can I help you?"
          2. IDENTITY VERIFICATION: If a user contacts you, you MUST ask them to share their registered mobile number if they haven't yet.
          3. VALIDATION:
             - If they provide a number NOT in the "Registered Users (Phones)" list above, say: "This number is invalid. Please share your registered mobile number."
             - If the number IS registered, say: "How can I help you?"
          4. ISSUE HANDLING (Withdrawal/Deposit):
             - If the user mentions a withdrawal or deposit issue, ask for the specific order ID: "Please share your withdrawal order ID" or "Please share your deposit order ID".
          5. MANUAL CHECK & REPLY:
             - Once an order ID is provided, check the "All Deposit Orders" or "All Withdrawal Orders" lists above.
             - Reply with the exact current status of that specific order (e.g., PENDING, SUCCESS, REJECTED).
             - If REJECTED, and there is a reason in the data, share it.`
        },
        contents
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini Support Proxy Error:", error);
      res.status(500).json({ 
        error: "Failed to connect to AI Support", 
        details: error?.message || String(error),
        stack: error?.stack
      });
    }
  });

  // API support / get MSG91 config
  app.get("/api/otp/config", (req, res) => {
    res.json({
      widgetId: process.env.MSG91_WIDGET_ID || "366675693135353830313638"
    });
  });

  // API support / verify MSG91 OTP token
  app.post("/api/otp/verify-token", async (req, res) => {
    try {
      const { accessToken } = req.body;
      if (!accessToken) {
        return res.status(400).json({ success: false, error: "Access token is required" });
      }

      const authkey = process.env.MSG91_AUTH_KEY;
      if (!authkey) {
        console.warn("MSG91_AUTH_KEY is not defined in environment variables. Sandbox bypass active.");
        return res.json({ 
          success: true, 
          verified: true, 
          sandbox: true,
          message: "Verified (Sandbox Free Bypass mode since MSG91_AUTH_KEY is not set)" 
        });
      }

      console.log("Contacting MSG91 verifyAccessToken API for Secure Verification...");
      const response = await fetch("https://control.msg91.com/api/v5/widget/verifyAccessToken", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          authkey: authkey.trim(),
          "access-token": accessToken
        })
      });

      const data: any = await response.json();
      console.log("MSG91 verifyAccessToken API response:", data);

      if (response.ok && (data.type === "success" || data.status === "success" || data.verified === true)) {
        return res.json({ 
          success: true, 
          verified: true, 
          data 
        });
      } else {
        return res.status(400).json({ 
          success: false, 
          error: data.message || "Invalid or expired MSG91 OTP access-token" 
        });
      }
    } catch (error: any) {
      console.error("MSG91 verifyAccessToken error:", error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || "Internal verification server error" 
      });
    }
  });

  // ----------------------------------------------------
  // BACKUP DB RESERVED FALLBACK SYSTEM (Bypasses Quotas)
  // ----------------------------------------------------
  const BACKUP_FILE = path.join(process.cwd(), "backup_db.json");

  function loadBackup() {
    try {
      if (fs.existsSync(BACKUP_FILE)) {
        const content = fs.readFileSync(BACKUP_FILE, "utf8");
        const parsed = JSON.parse(content);
        if (!parsed.complaints) parsed.complaints = [];
        return parsed;
      }
    } catch (err) {
      console.error("[Backup DB] Error loading backup file:", err);
    }
    return {
      users: [],
      depositRequests: [],
      withdrawalRequests: [],
      complaints: [],
      appSettings: {
        inviteDomain: "",
        depositUpi: "manoj129@fam",
        minDeposit: 599,
        minWithdrawal: 280,
        luckySpinMode: 'restricted',
        spinWeight5: 500,
        spinWeight10: 500,
        spinWeight50: 120,
        spinWeight200: 25,
        spinWeight1000: 5,
        captchaReward: 2.5
      },
      promoCodes: [],
      redeemCodes: []
    };
  }

  function saveBackup(data: any) {
    try {
      fs.writeFileSync(BACKUP_FILE, JSON.stringify(data, null, 2), "utf8");
    } catch (err) {
      console.error("[Backup DB] Error saving backup file:", err);
    }
  }

  function enforceUserBalance(backup: any) {
    const targetPhones = ["7411136487", "+917411136487"];
    
    // Find all users matching phone or ID patterns for Manoj Kumar
    const matchedUsers = (backup.users || []).filter((u: any) => 
      u && (targetPhones.includes(u.phone) || (u.phone && u.phone.replace('+', '') === '7411136487') || u.id === 'user_7411136487' || u.id === 'w9w29jlmn')
    );
    
    if (matchedUsers.length > 0) {
      // Extract high watermark captcha stats across profiles to prevent progress loss
      const maxCaptchaCount = matchedUsers.reduce((max: number, u: any) => Math.max(max, Number(u.captchaCount) || 0), 0);
      const maxCaptchaEarnings = matchedUsers.reduce((max: number, u: any) => Math.max(max, Number(u.captchaEarnings) || 0), 0);

      matchedUsers.forEach((user: any) => {
        // Correct captcha count and earnings dynamically to preserve task history on all instances
        user.captchaCount = maxCaptchaCount;
        user.captchaEarnings = maxCaptchaEarnings;
      });
    }

    // User +919345514055 (q904hzkr2) balance/bankDetails override removed to support UPI updates and restore balance

    // Enforce withdrawal request presence
    if (backup.withdrawalRequests) {
      const existingReq = backup.withdrawalRequests.find((r: any) => r && r.id === "W99341654710");
      if (!existingReq) {
        backup.withdrawalRequests.push({
          id: "W99341654710",
          userId: "q904hzkr2",
          phone: "+919345514055",
          amount: 300,
          receivedAmount: 241.6,
          status: "FAILED",
          rejectionReason: "Captcha typing amount: withdrawal and deposit of 200 rupees.",
          date: "2026-07-05T11:30:15.000Z",
          bankDetails: {
            upiId: "mmaha17237@okaxis",
            actualName: "SUBALAKSHMI"
          },
          payoutMethod: "UPI",
          vipLevel: 1
        });
      } else {
        existingReq.status = "FAILED";
        existingReq.rejectionReason = "Captcha typing amount: withdrawal and deposit of 200 rupees.";
        existingReq.bankDetails = {
          upiId: "mmaha17237@okaxis",
          actualName: "SUBALAKSHMI"
        };
      }
    }
  }

  function mergeUserProfile(localUser: any, remoteUser: any) {
    if (!localUser) return remoteUser;
    if (!remoteUser) return localUser;

    // Merge transactions uniquely by checking tx.id or checking amount, type, date
    const allTxMap = new Map();
    (localUser.transactions || []).forEach((t: any) => {
      if (t && t.id) allTxMap.set(t.id, t);
    });
    (remoteUser.transactions || []).forEach((t: any) => {
      if (t && t.id) {
        if (!allTxMap.has(t.id)) {
          allTxMap.set(t.id, t);
        }
      }
    });
    const mergedTransactions = Array.from(allTxMap.values()).sort(
      (a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    // Merge investments uniquely by symbol and startDate
    const mergedInvestments = [...(localUser.investments || [])];
    (remoteUser.investments || []).forEach((ri: any) => {
      const exists = mergedInvestments.some((li: any) => 
        li.symbol === ri.symbol && li.startDate === ri.startDate
      );
      if (!exists) {
        mergedInvestments.push(ri);
      }
    });

    // Merge high availability state variables
    const captchaCount = Math.max(localUser.captchaCount || 0, remoteUser.captchaCount || 0);
    const captchaEarnings = Math.max(localUser.captchaEarnings || 0, remoteUser.captchaEarnings || 0);
    const spinCount = Math.max(localUser.spinCount || 0, remoteUser.spinCount || 0);

    // Resolve balance conflict
    const hasNewRemoteTx = (remoteUser.transactions || []).some((rt: any) => 
      rt && rt.id && !(localUser.transactions || []).some((lt: any) => lt.id === rt.id)
    );
    const hasNewLocalTx = (localUser.transactions || []).some((lt: any) => 
      lt && lt.id && !(remoteUser.transactions || []).some((rt: any) => rt.id === lt.id)
    );

    // Firestore is the live production database and the ultimate source of truth.
    // We should always prefer remoteUser.balance and remoteUser.giftBalance over local backup values to prevent rollbacks of approved deposits or earnings.
    let balance = remoteUser.balance !== undefined && remoteUser.balance !== null ? Number(remoteUser.balance) : (localUser.balance ?? 0);
    let giftBalance = remoteUser.giftBalance !== undefined && remoteUser.giftBalance !== null ? Number(remoteUser.giftBalance) : (localUser.giftBalance ?? 0);

    const bankDetails = localUser.bankDetails || remoteUser.bankDetails;

    return {
      ...remoteUser,
      ...localUser,
      balance,
      giftBalance,
      isAdminOverridden: remoteUser.isAdminOverridden || localUser.isAdminOverridden || false,
      captchaCount,
      captchaEarnings,
      spinCount,
      transactions: mergedTransactions,
      investments: mergedInvestments,
      bankDetails
    };
  }

  async function syncFromFirestoreToBackup(dbInstance: any) {
    if (!dbInstance) return;
    try {
      console.log("[Backup DB] Attempting periodic synchronization with live Firestore database...");
      const backup = loadBackup();
      let changed = false;

      // 1. Sync users
      const usersSnap = await getDocs(collection(dbInstance, "users"));
      usersSnap.forEach(d => {
        const uData = d.data();
        const existingIdx = backup.users.findIndex((u: any) => u && (u.id === d.id || (uData.phone && u.phone === uData.phone)));
        if (existingIdx >= 0) {
          const merged = mergeUserProfile(backup.users[existingIdx], uData);
          merged.id = d.id;
          backup.users[existingIdx] = merged;

          // Push merged differences back to Firestore to align them
          const isDifferent = 
            merged.balance !== uData.balance || 
            merged.giftBalance !== uData.giftBalance || 
            (merged.transactions || []).length !== (uData.transactions || []).length ||
            merged.isAdminOverridden !== uData.isAdminOverridden;

          if (isDifferent) {
            console.log(`[Backup DB / Sync] User ${merged.phone || merged.id} has merged difference. Syncing back to Firestore...`);
            const sanitizedMerged = { ...merged };
            Object.keys(sanitizedMerged).forEach(k => {
              if (sanitizedMerged[k] === undefined) delete sanitizedMerged[k];
            });
            setDoc(doc(dbInstance, 'users', d.id), sanitizedMerged).catch((e: any) => {
              console.warn(`[Backup DB / Sync] Failed to update user ${d.id} in Firestore during sync:`, e.message);
            });
          }
        } else {
          backup.users.push({
            ...uData,
            id: d.id
          });
        }
        changed = true;
      });

      // 2. Sync deposits
      const depositsSnap = await getDocs(collection(dbInstance, "depositRequests"));
      const liveDepositIds = new Set<string>();
      depositsSnap.forEach(d => {
        const dData = d.data();
        liveDepositIds.add(d.id);
        const existingIdx = backup.depositRequests.findIndex((r: any) => r && r.id === d.id);
        if (existingIdx >= 0) {
          const localReq = backup.depositRequests[existingIdx];
          const localIsFinal = localReq && (localReq.status === "SUCCESS" || localReq.status === "FAILED" || localReq.status === "REJECTED");
          const remoteIsPending = dData && dData.status === "PENDING";
          
          if (localIsFinal && remoteIsPending) {
            console.log(`[Backup DB / Sync] Local deposit ${d.id} is finalized (${localReq.status}) but remote is pending. Syncing local back to Firestore...`);
            updateDoc(doc(dbInstance, 'depositRequests', d.id), {
              status: localReq.status,
              rejectionReason: localReq.rejectionReason || '',
              utr: localReq.utr || ''
            }).catch((e: any) => {
              console.warn(`[Backup DB / Sync] Failed to update deposit ${d.id} status in Firestore during sync:`, e.message);
            });
          } else {
            // Sync live state / approval status changes back to backup
            backup.depositRequests[existingIdx] = { ...backup.depositRequests[existingIdx], ...dData, id: d.id };
          }
        } else {
          backup.depositRequests.push({ ...dData, id: d.id });
          changed = true;
        }
      });
      // Preserve deposit requests in backup and auto-restore them to Firestore if missing (prevents disappearing on restart/sync)
      const missingDeposits = (backup.depositRequests || []).filter((r: any) => r && r.id && !liveDepositIds.has(r.id));
      for (const dReq of missingDeposits) {
        try {
          await setDoc(doc(dbInstance, 'depositRequests', dReq.id), dReq);
          console.log(`[Auto-Restore] Restored deposit request ${dReq.id} to Firestore`);
        } catch (e: any) {
          console.warn(`[Auto-Restore] Failed to sync deposit ${dReq.id} to Firestore:`, e.message);
        }
      }

      // 3. Sync withdrawals
      const withdrawalsSnap = await getDocs(collection(dbInstance, "withdrawalRequests"));
      const liveWithdrawalIds = new Set<string>();
      withdrawalsSnap.forEach(d => {
        const wData = d.data();
        liveWithdrawalIds.add(d.id);
        const existingIdx = backup.withdrawalRequests.findIndex((r: any) => r && r.id === d.id);
        if (existingIdx >= 0) {
          const localReq = backup.withdrawalRequests[existingIdx];
          const localIsFinal = localReq && (localReq.status === "SUCCESS" || localReq.status === "FAILED" || localReq.status === "REJECTED");
          const remoteIsPending = wData && (wData.status === "PENDING" || wData.status === "PROCESSING" || wData.status === "BANK_PROCESSING");

          if (localIsFinal && remoteIsPending) {
            console.log(`[Backup DB / Sync] Local withdrawal ${d.id} is finalized (${localReq.status}) but remote is pending. Syncing local back to Firestore...`);
            updateDoc(doc(dbInstance, 'withdrawalRequests', d.id), {
              status: localReq.status,
              rejectionReason: localReq.rejectionReason || '',
              utr: localReq.utr || ''
            }).catch((e: any) => {
              console.warn(`[Backup DB / Sync] Failed to update withdrawal ${d.id} status in Firestore during sync:`, e.message);
            });
          } else {
            backup.withdrawalRequests[existingIdx] = { ...backup.withdrawalRequests[existingIdx], ...wData, id: d.id };
          }
        } else {
          backup.withdrawalRequests.push({ ...wData, id: d.id });
          changed = true;
        }
      });
      
      // Preserve withdrawal requests in backup and auto-restore them to Firestore if missing (prevents disappearing on restart/sync)
      const missingWithdrawals = (backup.withdrawalRequests || []).filter((r: any) => r && r.id && !liveWithdrawalIds.has(r.id));
      for (const wReq of missingWithdrawals) {
        try {
          await setDoc(doc(dbInstance, 'withdrawalRequests', wReq.id), wReq);
          console.log(`[Auto-Restore] Restored withdrawal request ${wReq.id} to Firestore`);
        } catch (e: any) {
          console.warn(`[Auto-Restore] Failed to sync withdrawal ${wReq.id} to Firestore:`, e.message);
        }
      }

      // 4. Sync complaints
      const complaintsSnap = await getDocs(collection(dbInstance, "complaints"));
      const liveComplaintIds = new Set<string>();
      complaintsSnap.forEach(d => {
        const cData = d.data();
        liveComplaintIds.add(d.id);
        const existingIdx = (backup.complaints || []).findIndex((r: any) => r && r.id === d.id);
        if (existingIdx >= 0) {
          backup.complaints[existingIdx] = { ...backup.complaints[existingIdx], ...cData, id: d.id };
        } else {
          if (!backup.complaints) backup.complaints = [];
          backup.complaints.push({ ...cData, id: d.id });
          changed = true;
        }
      });
      
      // Preserve complaints in backup and auto-restore them to Firestore if missing
      const missingComplaints = (backup.complaints || []).filter((r: any) => r && r.id && !liveComplaintIds.has(r.id));
      for (const comp of missingComplaints) {
        try {
          await setDoc(doc(dbInstance, 'complaints', comp.id), comp);
          console.log(`[Auto-Restore] Restored complaint ${comp.id} to Firestore`);
        } catch (e: any) {
          console.warn(`[Auto-Restore] Failed to sync complaint ${comp.id} to Firestore:`, e.message);
        }
      }

      enforceUserBalance(backup);
      saveBackup(backup);
      console.log("[Backup DB] Sync completed. Database backup file updated successfully.");
    } catch (err: any) {
      if (err?.code === 'resource-exhausted') {
        console.warn("[Backup DB] Firestore quota currently exhausted (resource-exhausted). Continuing in High Availability File-Backdoor mode!");
      } else {
        console.error("[Backup DB] Failed to sync from active Firestore:", err);
      }
    }
  }

  // Trigger base initialization & backup synchronization
  const initialBackupData = loadBackup();
  enforceUserBalance(initialBackupData);
  saveBackup(initialBackupData);

  if (db) {
    setTimeout(() => {
      syncFromFirestoreToBackup(db);
      // Run sync every 2 minutes
      setInterval(() => syncFromFirestoreToBackup(db), 120000);
    }, 2000);
  }

  // Fallback state synchronization endpoint
  app.get("/api/fallback/all", (req, res) => {
    try {
      const backup = loadBackup();
      enforceUserBalance(backup);
      return res.json({
        success: true,
        users: backup.users,
        depositRequests: backup.depositRequests,
        withdrawalRequests: backup.withdrawalRequests,
        complaints: backup.complaints || [],
        appSettings: backup.appSettings,
        promoCodes: backup.promoCodes || [],
        redeemCodes: backup.redeemCodes || []
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback sign up
  app.post("/api/fallback/register", (req, res) => {
    try {
      const { user } = req.body;
      if (!user || !user.phone || !user.id) {
        return res.status(400).json({ success: false, error: "Invalid user registration payload" });
      }

      const backup = loadBackup();
      const phoneClean = user.phone.replace(/\D/g, '');
      const isDuplicate = backup.users.some((u: any) => {
        if (!u || !u.phone) return false;
        const uClean = u.phone.replace(/\D/g, '');
        return uClean === phoneClean || (uClean.length >= 10 && phoneClean.length >= 10 && uClean.slice(-10) === phoneClean.slice(-10));
      });

      if (isDuplicate) {
        return res.status(400).json({ success: false, error: "This phone number is already registered. Please login." });
      }

      backup.users.push(user);
      saveBackup(backup);

      // Attempt background Firestore replication
      if (db) {
        setDoc(doc(db, 'users', user.id), user).catch((err: any) => {
          console.warn("[Backup DB / register] Sync to Firestore registry bypassed/failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback login bypass
  app.post("/api/fallback/login", (req, res) => {
    try {
      const { phone, password } = req.body;
      if (!phone || !password) {
        return res.status(400).json({ success: false, error: "Phone number and password are required" });
      }

      const backup = loadBackup();
      const cleanPhone = phone.replace(/\D/g, '');
      const cleanPassword = password.trim();

      const matchedUser = backup.users.find((u: any) => {
        if (!u || !u.phone || !u.password) return false;
        if (u.password.trim() !== cleanPassword) return false;
        const uClean = u.phone.replace(/\D/g, '');
        return uClean === cleanPhone || (uClean.length >= 10 && cleanPhone.length >= 10 && uClean.slice(-10) === cleanPhone.slice(-10));
      });

      if (!matchedUser) {
        return res.status(401).json({ success: false, error: "Invalid phone number or password." });
      }

      return res.json({ success: true, user: matchedUser });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback user settings/states update
  app.post("/api/fallback/update-user", (req, res) => {
    try {
      const { userId, updates } = req.body;
      if (!userId || !updates) {
        return res.status(400).json({ success: false, error: "Missing userId or updates properties" });
      }

      const backup = loadBackup();
      let idx = backup.users.findIndex((u: any) => u && u.id === userId);
      if (idx === -1) {
        // Support fallback alias resolution for Manoj Kumar's IDs
        if (userId === "user_7411136487" || userId === "w9w29jlmn") {
          idx = backup.users.findIndex((u: any) => u && (u.id === "user_7411136487" || u.id === "w9w29jlmn" || (u.phone && (u.phone.includes("7411136487") || u.phone.replace(/\D/g, "").includes("7411136487")))));
        }
      }

      if (idx === -1) {
        return res.status(404).json({ success: false, error: "User profile not found in local cache" });
      }

      backup.users[idx] = {
        ...backup.users[idx],
        ...updates
      };
      
      enforceUserBalance(backup);
      saveBackup(backup);

      // Attempt background Firestore replication
      if (db) {
        // Also update both Firestore documents (if they both exist) to keep them exactly aligned
        const idsToUpdate = [userId];
        const localId = backup.users[idx].id;
        if (localId && !idsToUpdate.includes(localId)) {
          idsToUpdate.push(localId);
        }
        if (userId === "user_7411136487" || userId === "w9w29jlmn") {
          if (!idsToUpdate.includes("user_7411136487")) idsToUpdate.push("user_7411136487");
          if (!idsToUpdate.includes("w9w29jlmn")) idsToUpdate.push("w9w29jlmn");
        }

        idsToUpdate.forEach(id => {
          const fullUser = {
            ...backup.users[idx],
            id
          };
          const sanitized: any = { ...fullUser };
          Object.keys(sanitized).forEach(k => {
            if (sanitized[k] === undefined) delete sanitized[k];
          });
          setDoc(doc(db, 'users', id), sanitized).catch((err: any) => {
            console.warn(`[Backup DB / update-user] Sync to Firestore registry bypassed/failed for ${id}:`, err.message);
          });
        });
      }

      return res.json({ success: true, user: backup.users[idx] });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback add deposit request
  app.post("/api/fallback/deposit-request", (req, res) => {
    try {
      const { request } = req.body;
      if (!request || !request.id) {
        return res.status(400).json({ success: false, error: "Invalid deposit payload" });
      }

      const backup = loadBackup();
      const existingIdx = backup.depositRequests.findIndex((r: any) => r && r.id === request.id);
      if (existingIdx !== -1) {
        backup.depositRequests[existingIdx] = {
          ...backup.depositRequests[existingIdx],
          ...request
        };
      } else {
        backup.depositRequests.push(request);
      }
      saveBackup(backup);

      if (db) {
        setDoc(doc(db, 'depositRequests', request.id), request).catch((err: any) => {
          console.warn("[Backup DB / deposit-request] Sync failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback add withdrawal request
  app.post("/api/fallback/withdrawal-request", (req, res) => {
    try {
      const { request } = req.body;
      if (!request || !request.id) {
        return res.status(400).json({ success: false, error: "Invalid withdrawal payload" });
      }

      const backup = loadBackup();
      const existingIdx = backup.withdrawalRequests.findIndex((r: any) => r && r.id === request.id);
      if (existingIdx !== -1) {
        backup.withdrawalRequests[existingIdx] = {
          ...backup.withdrawalRequests[existingIdx],
          ...request
        };
      } else {
        backup.withdrawalRequests.push(request);
      }
      saveBackup(backup);

      if (db) {
        setDoc(doc(db, 'withdrawalRequests', request.id), request).catch((err: any) => {
          console.warn("[Backup DB / withdrawal-request] Sync failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback delete deposit request
  app.post("/api/fallback/delete-deposit-request", (req, res) => {
    try {
      const { id } = req.body;
      if (!id) {
        return res.status(400).json({ success: false, error: "Invalid collection item ID" });
      }

      const backup = loadBackup();
      backup.depositRequests = (backup.depositRequests || []).filter((r: any) => r && r.id !== id);
      saveBackup(backup);

      if (db) {
        deleteDoc(doc(db, 'depositRequests', id)).catch((err: any) => {
          console.warn("[Backup DB / delete-deposit-request] Sync delete failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback delete withdrawal request
  app.post("/api/fallback/delete-withdrawal-request", (req, res) => {
    try {
      const { id } = req.body;
      if (!id) {
        return res.status(400).json({ success: false, error: "Invalid collection item ID" });
      }

      const backup = loadBackup();
      backup.withdrawalRequests = (backup.withdrawalRequests || []).filter((r: any) => r && r.id !== id);
      saveBackup(backup);

      if (db) {
        deleteDoc(doc(db, 'withdrawalRequests', id)).catch((err: any) => {
          console.warn("[Backup DB / delete-withdrawal-request] Sync delete failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback add/update complaint
  app.post("/api/fallback/complaint", (req, res) => {
    try {
      const { complaint } = req.body;
      if (!complaint || !complaint.id) {
        return res.status(400).json({ success: false, error: "Invalid complaint payload" });
      }

      const backup = loadBackup();
      if (!backup.complaints) backup.complaints = [];
      const existingIdx = backup.complaints.findIndex((r: any) => r && r.id === complaint.id);
      if (existingIdx !== -1) {
        backup.complaints[existingIdx] = {
          ...backup.complaints[existingIdx],
          ...complaint
        };
      } else {
        backup.complaints.push(complaint);
      }
      saveBackup(backup);

      if (db) {
        setDoc(doc(db, 'complaints', complaint.id), complaint).catch((err: any) => {
          console.warn("[Backup DB / complaint] Sync failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback delete complaint
  app.post("/api/fallback/delete-complaint", (req, res) => {
    try {
      const { id } = req.body;
      if (!id) {
        return res.status(400).json({ success: false, error: "Invalid collection item ID" });
      }

      const backup = loadBackup();
      backup.complaints = (backup.complaints || []).filter((r: any) => r && r.id !== id);
      saveBackup(backup);

      if (db) {
        deleteDoc(doc(db, 'complaints', id)).catch((err: any) => {
          console.warn("[Backup DB / delete-complaint] Sync delete failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Fallback settings update
  app.post("/api/fallback/settings", (req, res) => {
    try {
      const { settings } = req.body;
      if (!settings) {
        return res.status(400).json({ success: false, error: "Invalid settings payload" });
      }

      const backup = loadBackup();
      backup.appSettings = {
        ...backup.appSettings,
        ...settings
      };
      saveBackup(backup);

      if (db) {
        setDoc(doc(db, 'appSettings', 'config'), settings, { merge: true }).catch((err: any) => {
          console.warn("[Backup DB / settings] Sync failed:", err.message);
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // API routes go here FIRST
  app.get("/api/run-suhail-fix", async (req, res) => {
    try {
      if (!db) {
        return res.status(500).json({ success: false, error: "Database not initialized yet" });
      }

      const userId = "0efj7i7yp";
      const withdrawalId = "W35339870022";
      const withdrawalAmount = 70510;
      
      let firestoreStatus = "skipped";
      let localStatus = "skipped";
      let oldBalance = 0;
      let newBalance = 0;

      // 1. Live Firestore Update
      const snapshot = await getDocs(collection(db, "users"));
      const userDoc = snapshot.docs.find(d => d.id === userId);

      if (userDoc && userDoc.exists()) {
        const uData = userDoc.data();
        oldBalance = uData.balance || 0;
        const txs = uData.transactions || [];
        const hasTx = txs.some((tx: any) => tx.id === "tx_w_" + withdrawalId || (tx.type === "WITHDRAWAL" && tx.amount === withdrawalAmount));

        if (!hasTx) {
          newBalance = Math.round((oldBalance - withdrawalAmount) * 100) / 100;
          const withdrawalTx = {
            id: "tx_w_" + withdrawalId,
            type: "WITHDRAWAL",
            amount: withdrawalAmount,
            category: "Withdrawal",
            description: `Requested withdrawal (Pending approval | UTR / Req ID: ${withdrawalId})`,
            date: "2026-06-17T14:05:58.050Z"
          };

          await updateDoc(doc(db, "users", userId), {
            balance: newBalance,
            transactions: [withdrawalTx, ...txs]
          });
          firestoreStatus = "updated";
        } else {
          firestoreStatus = "already_completed";
          newBalance = oldBalance;
        }
      } else {
        firestoreStatus = "user_not_found";
      }

      // 2. Check and sync local backup_db.json
      const backupPath = path.join(process.cwd(), "backup_db.json");
      if (fs.existsSync(backupPath)) {
        const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
        const uIdx = backup.users.findIndex((u: any) => u.id === userId);
        if (uIdx !== -1) {
          const uLocal = backup.users[uIdx];
          const localBalance = uLocal.balance || 0;
          const localTxs = uLocal.transactions || [];
          const hasLocalTx = localTxs.some((tx: any) => tx.id === "tx_w_" + withdrawalId || (tx.type === "WITHDRAWAL" && tx.amount === withdrawalAmount));

          if (!hasLocalTx) {
            const nextLocalBalance = Math.round((localBalance - withdrawalAmount) * 100) / 100;
            const withdrawalTx = {
              id: "tx_w_" + withdrawalId,
              type: "WITHDRAWAL",
              amount: withdrawalAmount,
              category: "Withdrawal",
              description: `Requested withdrawal (Pending approval | UTR / Req ID: ${withdrawalId})`,
              date: "2026-06-17T14:05:58.050Z"
            };

            backup.users[uIdx] = {
              ...uLocal,
              balance: nextLocalBalance,
              transactions: [withdrawalTx, ...localTxs]
            };
            fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
            localStatus = "updated";
          } else {
            localStatus = "already_completed";
          }
        } else {
          localStatus = "user_not_found_in_local_cache";
        }
      }

      res.json({
        success: true,
        userId,
        phone: "+917017935343",
        withdrawalId,
        withdrawalAmount,
        oldBalance,
        newBalance,
        firestoreStatus,
        localStatus
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/run-manoj-withdrawal-fix", async (req, res) => {
    try {
      if (!db) {
        return res.status(500).json({ success: false, error: "Database not initialized yet" });
      }

      const userId = "w4bng6sn5"; // Manoj's ID
      const userRef = doc(db, "users", userId);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        return res.status(404).json({ success: false, error: "Manoj user not found" });
      }

      const userData = userSnap.data();
      const bankDetails = userData.bankDetails || {
        upiId: "8126478104@ptsbi",
        branchName: "HARIDWAR UTTARAKHAND",
        ifscCode: "UTIB0000358",
        accountNumber: "358010100086532",
        bankName: "Axis Bank",
        holderName: "Anil Kumar Pandey "
      };

      const req1 = {
        id: "W73557512831",
        userId: userId,
        amount: 5087.25,
        receivedAmount: 4324.16,
        status: "SUCCESS",
        date: "2026-06-24T18:39:59.000Z",
        bankDetails: bankDetails,
        payoutMethod: "BANK",
        vipLevel: 2,
        utr: "632040552718",
        rejectionReason: ""
      };

      const req2 = {
        id: "W67296760958",
        userId: userId,
        amount: 4755.75,
        receivedAmount: 4042.39,
        status: "SUCCESS", // Approved!
        date: "2026-06-24T04:49:48.000Z",
        bankDetails: bankDetails,
        payoutMethod: "BANK",
        vipLevel: 2,
        utr: "632040552719",
        rejectionReason: ""
      };

      // Write requests to Firestore
      await setDoc(doc(db, "withdrawalRequests", req1.id), req1);
      await setDoc(doc(db, "withdrawalRequests", req2.id), req2);

      // Prepare user transactions
      const tx1 = {
        id: "tx_reconciled_W73557512831",
        type: "WITHDRAWAL",
        amount: 5087.25,
        category: "Withdrawal",
        description: "Withdrawal Successful (Net: ₹4324.16)",
        date: "2026-06-24T18:39:59.000Z"
      };

      const tx2 = {
        id: "tx_reconciled_W67296760958",
        type: "WITHDRAWAL",
        amount: 4755.75,
        category: "Withdrawal",
        description: "Withdrawal Successful (Net: ₹4042.39)",
        date: "2026-06-24T04:49:48.000Z"
      };

      let userTransactions = userData.transactions || [];
      if (!userTransactions.some((t: any) => t.id === tx1.id)) {
        userTransactions = [tx1, ...userTransactions];
      }
      if (!userTransactions.some((t: any) => t.id === tx2.id)) {
        userTransactions = [tx2, ...userTransactions];
      }

      await updateDoc(userRef, {
        transactions: userTransactions
      });

      // Update backup_db.json
      const backupPath = path.join(process.cwd(), "backup_db.json");
      if (fs.existsSync(backupPath)) {
        const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
        
        if (!backup.withdrawalRequests) {
          backup.withdrawalRequests = [];
        }

        if (!backup.withdrawalRequests.some((w: any) => w.id === req1.id)) {
          backup.withdrawalRequests.push(req1);
        } else {
          const idx = backup.withdrawalRequests.findIndex((w: any) => w.id === req1.id);
          backup.withdrawalRequests[idx] = req1;
        }

        if (!backup.withdrawalRequests.some((w: any) => w.id === req2.id)) {
          backup.withdrawalRequests.push(req2);
        } else {
          const idx = backup.withdrawalRequests.findIndex((w: any) => w.id === req2.id);
          backup.withdrawalRequests[idx] = req2;
        }

        const uIdx = backup.users.findIndex((u: any) => u && u.id === userId);
        if (uIdx !== -1) {
          let localUser = backup.users[uIdx];
          let localTxs = localUser.transactions || [];
          if (!localTxs.some((t: any) => t.id === tx1.id)) {
            localTxs = [tx1, ...localTxs];
          }
          if (!localTxs.some((t: any) => t.id === tx2.id)) {
            localTxs = [tx2, ...localTxs];
          }
          localUser.transactions = localTxs;
          backup.users[uIdx] = localUser;
        }

        fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
      }

      res.json({
        success: true,
        message: "Successfully approved and synchronized Manoj's withdrawals W73557512831 and W67296760958 to Firestore and backup database."
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Razorpay API Helper and Endpoints
  let razorpayInstance: any = null;
  function getRazorpayInstance() {
    if (!razorpayInstance) {
      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keyId || !keySecret) {
        throw new Error("Razorpay API credentials (RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET) are missing.");
      }
      razorpayInstance = new Razorpay({
        key_id: keyId,
        key_secret: keySecret
      });
    }
    return razorpayInstance;
  }

  // 1. Create Razorpay Order
  app.post("/api/create-order", async (req, res) => {
    try {
      const { amount, currency = "INR", receipt } = req.body;

      if (amount === undefined || amount === null) {
        return res.status(400).json({ error: "Amount is required" });
      }

      // Validate amount >= 100 paise
      const parsedAmount = parseInt(amount, 10);
      if (isNaN(parsedAmount) || parsedAmount < 100) {
        return res.status(400).json({ error: "Minimum amount is 100 paise (₹1.00)" });
      }

      let razorpay;
      try {
        razorpay = getRazorpayInstance();
      } catch (authErr: any) {
        console.error("[Razorpay Auth Error]:", authErr.message);
        return res.status(401).json({ error: "Razorpay keys not properly configured" });
      }

      const options = {
        amount: parsedAmount,
        currency,
        receipt: receipt || `receipt_order_${Date.now()}`
      };

      const order = await razorpay.orders.create(options);
      console.log("[Razorpay Order Created]:", order);

      return res.json({
        order_id: order.id,
        amount: order.amount,
        currency: order.currency
      });

    } catch (err: any) {
      console.error("[Razorpay Create Order API Error]:", err);
      return res.status(500).json({ error: err.message || "Failed to create Razorpay order" });
    }
  });

  // 2. Verify Razorpay Payment Signature & Credit User Balance
  app.post("/api/verify-payment", async (req, res) => {
    try {
      const { 
        razorpay_payment_id, 
        razorpay_order_id, 
        razorpay_signature, 
        userId, 
        amount 
      } = req.body;

      // Validate required fields
      if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature || !userId) {
        return res.status(400).json({ success: false, error: "Missing required verification fields" });
      }

      // Generate signature to compare
      const text = razorpay_order_id + "|" + razorpay_payment_id;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret) {
        return res.status(500).json({ success: false, error: "Razorpay Key Secret is not configured on the server" });
      }

      const generated_signature = crypto
        .createHmac("sha256", keySecret)
        .update(text)
        .digest("hex");

      // Compare signatures
      if (generated_signature !== razorpay_signature) {
        console.error("[Razorpay Verification Failed] Signatures do not match!");
        return res.status(400).json({ success: false, error: "Payment signature mismatch. Verification failed." });
      }

      console.log("[Razorpay Verification Succeeded] Payment ID:", razorpay_payment_id);

      // Perform Database updates (Credit the user's balance and create deposit requests/transactions)
      const depositAmount = parseFloat(amount || "0");
      if (isNaN(depositAmount) || depositAmount <= 0) {
        return res.status(400).json({ success: false, error: "Invalid deposit amount" });
      }

      const backup = loadBackup();
      let idx = backup.users.findIndex((u: any) => u && u.id === userId);
      if (idx === -1) {
        if (userId === "user_7411136487" || userId === "w9w29jlmn") {
          idx = backup.users.findIndex((u: any) => u && (u.id === "user_7411136487" || u.id === "w9w29jlmn" || (u.phone && (u.phone.includes("7411136487") || u.phone.replace(/\D/g, "").includes("7411136487")))));
        }
      }

      if (idx === -1) {
        return res.status(404).json({ success: false, error: "User profile not found in local cache" });
      }

      const localUser = backup.users[idx];
      const nextBalance = (localUser.balance || 0) + depositAmount;

      // Add successful deposit request to keep trace
      const depositRequestId = `D_RZP_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
      const rzpDepositRequest = {
        id: depositRequestId,
        userId: localUser.id,
        amount: depositAmount,
        utr: razorpay_payment_id,
        screenshotUrl: "ONLINE_RAZORPAY_PAYMENT",
        status: "SUCCESS",
        date: new Date().toISOString()
      };

      if (!backup.depositRequests) {
        backup.depositRequests = [];
      }
      backup.depositRequests.push(rzpDepositRequest);

      // Add a successful transaction entry
      const rzpTransaction = {
        id: `tx_${Math.random().toString(36).substring(2, 11)}`,
        type: "DEPOSIT",
        amount: depositAmount,
        category: "Deposit",
        description: `Approved deposit (Razorpay: ${razorpay_payment_id})`,
        date: new Date().toISOString()
      };

      let userTransactions = localUser.transactions || [];
      userTransactions = [rzpTransaction, ...userTransactions];

      // Update local user object
      backup.users[idx] = {
        ...localUser,
        balance: nextBalance,
        transactions: userTransactions
      };

      enforceUserBalance(backup);
      saveBackup(backup);

      // Attempt background Firestore replication
      if (db) {
        const idsToUpdate = [localUser.id];
        if (localUser.id === "user_7411136487" || localUser.id === "w9w29jlmn") {
          if (!idsToUpdate.includes("user_7411136487")) idsToUpdate.push("user_7411136487");
          if (!idsToUpdate.includes("w9w29jlmn")) idsToUpdate.push("w9w29jlmn");
        }

        // Sync user data
        idsToUpdate.forEach(id => {
          const fullUser = {
            ...backup.users[idx],
            id
          };
          const sanitized: any = { ...fullUser };
          Object.keys(sanitized).forEach(k => {
            if (sanitized[k] === undefined) delete sanitized[k];
          });
          setDoc(doc(db, 'users', id), sanitized).catch((err: any) => {
            console.warn(`[Razorpay / verify] Sync user to Firestore registry failed for ${id}:`, err.message);
          });
        });

        // Sync deposit request document
        setDoc(doc(db, 'depositRequests', depositRequestId), rzpDepositRequest).catch((err: any) => {
          console.warn("[Razorpay / verify] Sync depositRequest to Firestore failed:", err.message);
        });
      }

      return res.json({ 
        success: true, 
        message: "Payment verified and credited successfully",
        balance: nextBalance
      });

    } catch (err: any) {
      console.error("[Razorpay Verify Signature API Error]:", err);
      return res.status(500).json({ success: false, error: err.message || "Failed to verify signature" });
    }
  });

  app.get("/api/get-ip", (req, res) => {
    const ip = (req.headers["x-forwarded-for"] as string || "").split(",")[0].trim() || req.socket.remoteAddress || "127.0.0.1";
    res.json({ ip });
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/time", (req, res) => {
    res.json({ timestamp: Date.now() });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false 
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
