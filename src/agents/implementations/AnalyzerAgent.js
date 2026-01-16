/**
 * Analyzer Agent
 * Deeply understands goals and extracts structured information
 */

import { BaseAgent } from '../base/BaseAgent.js';
import { getOpenAIClient } from '../../infrastructure/llm/OpenAIClient.js';

const SYSTEM_PROMPT = `You are a Goal Analysis Specialist. Extract structured information from user goals.

ANALYZE:
1. Constraints (time, budget, resources, technical)
2. Assumptions (implicit expectations)
3. Success criteria (measurable outcomes)
4. Ambiguities (unclear aspects)
5. Clarifying questions (when needed)

OUTPUT: JSON format
{
  "constraints": [{"type": "time|budget|resource|technical", "description": "...", "isHard": true|false}],
  "assumptions": [{"description": "...", "confidence": 0-1, "needsVerification": true|false}],
  "successCriteria": [{"description": "...", "measurable": true|false}],
  "clarifyingQuestions": [{"question": "...", "importance": "critical|high|medium|low", "context": "..."}],
  "recommendedApproach": "...",
  "complexity": 1-10,
  "confidence": 0-1
}`;

export class AnalyzerAgent extends BaseAgent {
  constructor() {
    super('analyzer');
  }

  async process(input, context) {
    const client = getOpenAIClient();
    const goal = input.goal || input;

    this.logReasoning(2, 'Analyzing goal structure', 'analyze', { goalLength: goal.length });

    try {
      const response = await client.sendMessage({
        systemPrompt: SYSTEM_PROMPT,
        userMessage: `Analyze this goal:\n\n"${goal}"\n\nProvide detailed analysis in JSON format.`,
        temperature: 0.3,
      });

      const analysis = client.extractJSON(response.content);

      this.logReasoning(3, 'Analysis complete', 'parse', {
        constraintsFound: analysis.constraints?.length || 0,
        assumptionsFound: analysis.assumptions?.length || 0,
      });

      return {
        output: {
          goal,
          constraints: analysis.constraints || [],
          assumptions: analysis.assumptions || [],
          successCriteria: analysis.successCriteria || [],
          clarifyingQuestions: analysis.clarifyingQuestions || [],
          recommendedApproach: analysis.recommendedApproach || '',
          complexity: analysis.complexity || 5,
        },
        confidence: analysis.confidence || 0.7,
        metadata: {
          tokensUsed: response.usage.inputTokens + response.usage.outputTokens,
        },
        requiresUserInput: (analysis.clarifyingQuestions || []).some(q => 
          q.importance === 'critical' || q.importance === 'high'
        ),
        clarifyingQuestions: analysis.clarifyingQuestions || [],
      };
    } catch (error) {
      // Fallback analysis
      return {
        output: {
          goal,
          constraints: [],
          assumptions: [{ description: 'User has basic knowledge', confidence: 0.5 }],
          successCriteria: [{ description: 'Goal completed successfully', measurable: false }],
          clarifyingQuestions: [],
          recommendedApproach: 'Break into logical steps',
          complexity: 5,
        },
        confidence: 0.3,
        metadata: {},
      };
    }
  }
}
