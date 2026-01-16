/**
 * Explainer Agent
 * Makes AI reasoning transparent and understandable
 */

import { BaseAgent } from '../base/BaseAgent.js';
import { getOpenAIClient } from '../../infrastructure/llm/OpenAIClient.js';

const SYSTEM_PROMPT = `You are an Explanation Specialist. Make complex AI reasoning understandable.

EXPLAIN:
1. Summarize overall strategy
2. Explain key decisions
3. Document assumptions
4. Present alternatives considered
5. Provide actionable recommendations

Be clear, accessible, and build user confidence.

OUTPUT: JSON format
{
  "summary": "2-3 sentence overview",
  "keyInsights": [
    {
      "insight": "What was decided",
      "reasoning": "Why this decision",
      "alternatives": "What else was considered"
    }
  ],
  "assumptions": ["assumption 1", "assumption 2"],
  "recommendations": ["recommendation 1", "recommendation 2"],
  "nextSteps": ["step 1", "step 2"],
  "confidence": 0-1
}`;

export class ExplainerAgent extends BaseAgent {
  constructor() {
    super('explainer');
  }

  async process(input, context) {
    const client = getOpenAIClient();
    const { tasks, analysisResult, validationResult } = input;

    this.logReasoning(2, 'Generating explanation', 'explain', {
      taskCount: tasks.length,
    });

    let userMessage = `Explain the reasoning behind this task:\n\n`;
    userMessage += `GOAL: ${analysisResult.goal}\n\n`;
    userMessage += `FINAL TASKS (${tasks.length}):\n`;
    tasks.forEach((task, idx) => {
      userMessage += `${idx + 1}. ${task.title} [${task.priority}]\n`;
    });

    userMessage += `\n\nCOMPLEXITY: ${analysisResult.complexity}/10\n`;
    
    if (validationResult?.quality) {
      userMessage += `QUALITY SCORES:\n`;
      userMessage += `- Completeness: ${(validationResult.quality.completeness * 100).toFixed(0)}%\n`;
      userMessage += `- Feasibility: ${(validationResult.quality.feasibility * 100).toFixed(0)}%\n`;
      userMessage += `- Clarity: ${(validationResult.quality.clarity * 100).toFixed(0)}%\n`;
    }

    userMessage += `\n\nProvide clear explanation in JSON format.`;

    try {
      const response = await client.sendMessage({
        systemPrompt: SYSTEM_PROMPT,
        userMessage,
        temperature: 0.6,
      });

      const explanation = client.extractJSON(response.content);

      this.logReasoning(3, 'Explanation generated', 'format', {
        insightsCount: explanation.keyInsights?.length || 0,
      });

      return {
        output: {
          summary: explanation.summary || 'Task created successfully',
          keyInsights: explanation.keyInsights || [],
          assumptions: explanation.assumptions || [],
          recommendations: explanation.recommendations || [],
          nextSteps: explanation.nextSteps || ['Start with highest priority tasks'],
        },
        confidence: explanation.confidence || 0.75,
        metadata: {
          tokensUsed: response.usage.inputTokens + response.usage.outputTokens,
        },
      };
    } catch (error) {
      // Fallback explanation
      return {
        output: {
          summary: `Created ${tasks.length} tasks to achieve: ${analysisResult.goal}`,
          keyInsights: [
            {
              insight: 'Tasks ordered by priority and dependencies',
              reasoning: 'Ensures logical progression',
              alternatives: 'Could parallelize some tasks',
            },
          ],
          assumptions: ['User has necessary resources', 'Timeline is flexible'],
          recommendations: ['Start with high-priority tasks', 'Review dependencies'],
          nextSteps: ['Begin task 1', 'Monitor progress'],
        },
        confidence: 0.5,
        metadata: {},
      };
    }
  }
}
