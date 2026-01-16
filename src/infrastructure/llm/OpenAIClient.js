/**
 * OpenAI API Client
 * Drop-in replacement for Claude client
 */

export class OpenAIClient {
  constructor(apiKey = process.env.OPENAI_API_KEY) {
    this.apiKey = apiKey;
    this.model = 'gpt-4o'; // or 'gpt-4-turbo', 'gpt-4o-mini'
    this.baseUrl = 'https://api.openai.com/v1/chat/completions';
  }

  async sendMessage({ systemPrompt, userMessage, temperature = 0.7, maxTokens = 4000 }) {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    const messages = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: userMessage });

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        temperature: temperature,
        max_tokens: maxTokens,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content || '';

    return {
      content,
      usage: {
        inputTokens: data.usage?.prompt_tokens || 0,
        outputTokens: data.usage?.completion_tokens || 0,
      },
    };
  }

  extractJSON(text) {
    // Try to extract JSON from markdown or plain text
    const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/) || text.match(/\{[\s\S]*\}/) || text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const jsonStr = jsonMatch[1] || jsonMatch[0];
      return JSON.parse(jsonStr);
    }
    throw new Error('No JSON found in response');
  }
}

// Singleton instance
let client = null;

export function getOpenAIClient() {
  if (!client) {
    client = new OpenAIClient();
  }
  return client;
}
