import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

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
        Current Balance: ₹${state.balance}
        Budgets: ${JSON.stringify(state.budgets)}
        Investments: ${JSON.stringify(state.investments)}
        Recent Transactions: ${JSON.stringify((state.transactions || []).slice(0, 5))}
      `;

      const response = await ai.models.generateContent({ 
        model: "gemini-3-flash-preview",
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

      const historyText = history.map((h: any) => `${h.role === 'user' ? 'Customer' : 'Support Assistant'}: ${h.parts[0].text}`).join('\n');
      
      const contents = `
        Context:
        - We are Vivo Bank, a premier investment and banking platform in India.
        - User Phone: ${state.currentUser?.phone || 'N/A'}
        - User Balance: ₹${state.balance || 0}
        
        DATABASE SNAPSHOT FOR ANALYSIS:
        - Registered Users (Phones): ${state.registeredUsers?.map((u: any) => u.phone).join(', ') || 'None'}
        - All Deposit Orders: ${JSON.stringify(state.depositRequests?.map((r: any) => ({ id: r.id, amount: r.amount, status: r.status, date: r.date, utr: r.utr })) || [])}
        - All Withdrawal Orders: ${JSON.stringify(state.withdrawalRequests?.map((r: any) => ({ id: r.id, amount: r.amount, status: r.status, date: r.date })) || [])}
        - Current User Investments: ${JSON.stringify(state.investments || [])}
        - Current User Income History: ${JSON.stringify(state.transactions?.filter((t: any) => t.type === 'INCOME') || [])}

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
        model: "gemini-3-flash-preview",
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
    } catch (error) {
      console.error("Gemini Support Proxy Error:", error);
      res.status(500).json({ error: "Failed to connect to AI Support" });
    }
  });

  // API routes go here FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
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
