import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config({ path: process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development' });

const INVOKE_URL = "https://integrate.api.nvidia.com/v1/chat/completions";

export interface AI_SuggestedTransaction {
  label: string;
  type: 'income' | 'expense' | 'investment';
  amount: string;
  frequency: 'once' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'annually';
  start_date: string;
}

export async function analyzeTransactions(transactions: any[]): Promise<AI_SuggestedTransaction[]> {
  const prompt = `
You are an expert AI financial advisor.
I will give you a list of raw bank transactions (name, amount, date, category). 
Note: In Plaid, positive amounts are expenses (money leaving), negative amounts are income (money entering).

Your task:
1. Identify recurring income (like salary) and recurring expenses (like rent, Netflix, car payments, insurance).
2. Group similar transactions together to detect the frequency.
3. Output ONLY a valid JSON array of recurring transactions. Do NOT include markdown blocks or any other text.

JSON Schema:
[
  {
    "label": "Netflix", // clean name
    "type": "expense", // 'income' | 'expense' | 'investment'
    "amount": "15.99", // positive number as string
    "frequency": "monthly", // 'once' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'annually'
    "start_date": "2023-11-01" // YYYY-MM-DD
  }
]

Raw Transactions:
${JSON.stringify(transactions, null, 2)}
`;

  try {
    const response = await axios.post(
      INVOKE_URL,
      {
        model: "google/gemma-4-31b-it",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 4096,
        temperature: 0.2,
        top_p: 0.95,
        stream: false,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.NVIDIA_API_KEY}`,
          Accept: "application/json",
        },
      }
    );

    let content = response.data.choices[0].message.content;
    
    // Clean up markdown block if the model outputs it
    content = content.replace(/```json/g, '').replace(/```/g, '').trim();

    return JSON.parse(content);
  } catch (error: any) {
    console.error("AI Analysis failed:", error.response?.data || error.message);
    return [];
  }
}
