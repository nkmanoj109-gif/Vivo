# How to Create a Real Website & Solve Access Issues

This guide explains how to make your Vivo Finance Platform accessible to **everyone** (no login required) and how to move it to a professional domain.

## 1. Why do users see a "Google Sign-In" page?
If your friends see a Google login page instead of the app, it means you are sharing the **Private Development Link**.
- **WRONG:** `https://ais-dev-...` (This is only for YOU, the developer).
- **RIGHT:** `https://ais-pre-...` (This is the **Shared App URL** for your users).

### How to get the correct link:
1. Click the **Share** button (top right in AI Studio).
2. Look for **"Shared App URL"**.
3. Ensure the toggle is **ON**.
4. **Copy that link.** This link will not ask your friends for a Google login.

---

## 2. How to Create a "Real Website" (Custom Domain)
If you want your app to be `www.vivonumber1.com` instead of a Google URL, follow these 3 steps:

### Step A: Deploy to Cloud Run
1. Click the **Deploy** button in AI Studio.
2. Select **Cloud Run**.
3. Follow the steps to connect your Google Cloud account.
4. Once finished, you will get a permanent URL that stays alive forever.

### Step B: Connect Your Custom Domain
1. Buy a domain name (from sites like GoDaddy, Namecheap, or Google Domains).
2. In your [Google Cloud Console](https://console.cloud.google.com/), search for **"Cloud Run"**.
3. Go to **Manage Custom Domains**.
4. Click **Add Mapping** and follow the instructions to update your DNS records.

### Step C: Make it Publicly Accessible
For real websites, you must ensure Google Cloud doesn't block outsiders:
1. In Cloud Run, select your service.
2. Go to the **Security** tab.
3. Select **"Allow unauthenticated invocations"**. 
4. Save. Now anyone in the world can open your site.

---

## 3. Important Notes for "Real Website"
- **APK vs Web:** Your site is a **Progressive Web App (PWA)**. Users can click "Add to Home Screen" on their phones, and it will look and act like a real Android app.
- **Support:** If you get stuck with Cloud Run deployment, check the [Cloud Run Documentation](https://cloud.google.com/run/docs/mapping-custom-domains).

---
*For immediate tech support, use the Telegram links provided in the app.*
