
export async function getAdvisorInsight(state: any) {
  try {
    const response = await fetch('/api/ai/insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state })
    });
    if (!response.ok) return [];
    return await response.json();
  } catch (error) {
    console.error("Gemini Insight Error:", error);
    return [];
  }
}

export async function getSupportResponse(message: string, history: any[], state: any) {
  try {
    const response = await fetch('/api/ai/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, state })
    });
    
    if (!response.ok) {
      let errDetails = "Unknown error";
      try {
        const errJson = await response.json();
        errDetails = errJson.details || errJson.error || JSON.stringify(errJson);
      } catch (e) {
        // failed to parse json
      }
      return { 
        text: `I'm having trouble connecting to the support server. Error details: ${errDetails}. Please try again later.`, 
        transferToHuman: true 
      };
    }
    
    const data = await response.json();
    return { text: data.text, transferToHuman: data.text.includes("@Radika_Raman") };
  } catch (error) {
    console.error("Gemini Support Error:", error);
    return { text: "I'm having trouble connecting to the support server. Please ensure you have an active internet connection or contact support directly on Telegram @Radika_Raman.", transferToHuman: true };
  }
}
