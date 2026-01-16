/**
 * Claude API Client
 */

export class ClaudeClient {
  constructor(apiKey = process.env.ANTHROPIC_API_KEY) {
    this.apiKey = apiKey;
    this.model = 'claude-sonnet-4-20250514';
    this.baseUrl = 'https://api.anthropic.com/v1/messages';
  }

  async sendMessage({ systemPrompt, userMessage, temperature = 0.7, maxTokens = 4000 }) {
    if (!this.apiKey) {
      throw new Error('ANTHROPIC_API_KEY not configured');
    }

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: maxTokens,
        temperature,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Claude API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    const content = data.content.find(c => c.type === 'text')?.text || '';

    return {
      content,
      usage: {
        inputTokens: data.usage?.input_tokens || 0,
        outputTokens: data.usage?.output_tokens || 0,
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

export function getClaudeClient() {
  if (!client) {
    client = new ClaudeClient();
  }
  return client;
}
