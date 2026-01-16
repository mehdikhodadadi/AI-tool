/**
 * Refiner Agent
 * Iteratively improves task based on validation
 */

import { BaseAgent } from '../base/BaseAgent.js';
import { getOpenAIClient } from '../../infrastructure/llm/OpenAIClient.js';

const SYSTEM_PROMPT = `You are a Refinement Specialist. Improve task breakdowns based on validation feedback.

CRITICAL RULES:
1. NEVER return tasks with "undefined" titles or descriptions
2. If a task lacks a title, create a clear, descriptive one
3. If a task lacks description, write a detailed one
4. Fix critical issues first, then improve clarity
5. Ensure ALL tasks have: title, description, effort, priority

REFINE:
1. Fix undefined/missing fields immediately
2. Improve clarity and specificity
3. Add missing details from context
4. Preserve what works well
5. Document all changes

OUTPUT: JSON format with properly defined tasks
{
  "refinedTasks": [ 
    {
      "id": "task-1",
      "title": "Clear, specific title (NEVER undefined)",
      "description": "Detailed description (NEVER undefined)",
      "steps": ["step 1", "step 2"],
      "effort": {"min": 2, "max": 6, "likely": 4, "unit": "hours"},
      "priority": "high",
      "dependencies": [],
      "risks": []
    }
  ],
  "changes": [
    {
      "type": "modified",
      "taskId": "task-1",
      "field": "title",
      "reason": "Added proper title to replace undefined"
    }
  ],
  "reasoning": "Overall refinement strategy",
  "converged": true|false,
  "confidence": 0-1
}`;

export class RefinerAgent extends BaseAgent {
  constructor() {
    super('refiner');
  }

  async process(input, context) {
    const client = getOpenAIClient();
    const { tasks, validationResult, userFeedback } = input;

    this.logReasoning(2, 'Starting refinement', 'refine', {
      taskCount: tasks.length,
      issuesCount: validationResult.issues?.length || 0,
    });

    // If no critical issues and quality is good, skip refinement
    const hasCriticalIssues = (validationResult.issues || []).some(i => 
      i.severity === 'critical' || i.severity === 'high'
    );

    if (!hasCriticalIssues && validationResult.quality?.overall >= 0.75) {
      this.logReasoning(3, 'No refinement needed', 'skip', { quality: validationResult.quality.overall });
      return {
        output: {
          refinedTasks: tasks,
          changes: [],
          reasoning: 'Task is already high quality',
          converged: true,
        },
        confidence: 0.9,
        metadata: {},
      };
    }

    let userMessage = `Refine these tasks based on validation:\n\nCURRENT TASKS:\n`;
    tasks.forEach((task, idx) => {
      userMessage += `\n${idx + 1}. ${task.title}`;
      userMessage += `\n   ${task.description}`;
    });

    userMessage += `\n\nVALIDATION ISSUES:\n`;
    (validationResult.issues || []).forEach(issue => {
      userMessage += `\n- [${issue.severity.toUpperCase()}] ${issue.description}`;
      userMessage += `\n  Fix: ${issue.recommendation}`;
    });

    if (validationResult.suggestions?.length > 0) {
      userMessage += `\n\nSUGGESTIONS:\n`;
      validationResult.suggestions.forEach(sug => {
        userMessage += `\n- ${sug.description}`;
      });
    }

    if (userFeedback?.length > 0) {
      userMessage += `\n\nUSER FEEDBACK:\n`;
      userFeedback.forEach(fb => {
        userMessage += `\n- ${fb.content}`;
      });
    }

    userMessage += `\n\nRefine tasks to address issues. Return updated tasks in JSON format.`;

    try {
      const response = await client.sendMessage({
        systemPrompt: SYSTEM_PROMPT,
        userMessage,
        temperature: 0.5,
        maxTokens: 6000,
      });

      const refinement = client.extractJSON(response.content);

      const refinedTasks = (refinement.refinedTasks || tasks).map(task => ({
        ...task,
        updatedAt: new Date().toISOString(),
      }));

      this.logReasoning(3, 'Refinement complete', 'update', {
        changesCount: refinement.changes?.length || 0,
        converged: refinement.converged,
      });

      return {
        output: {
          refinedTasks,
          changes: refinement.changes || [],
          reasoning: refinement.reasoning || 'Tasks refined based on validation',
          converged: refinement.converged || false,
        },
        confidence: refinement.confidence || 0.7,
        metadata: {
          tokensUsed: response.usage.inputTokens + response.usage.outputTokens,
        },
      };
    } catch (error) {
      // Return original tasks if refinement fails
      return {
        output: {
          refinedTasks: tasks,
          changes: [],
          reasoning: 'Refinement failed, keeping original tasks',
          converged: false,
        },
        confidence: 0.5,
        metadata: {},
      };
    }
  }
}
