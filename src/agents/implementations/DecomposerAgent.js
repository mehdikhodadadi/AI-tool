/**
 * Decomposer Agent
 * Breaks goals into actionable tasks with dependencies
 */

import { BaseAgent } from '../base/BaseAgent.js';
import { getOpenAIClient } from '../../infrastructure/llm/OpenAIClient.js';

const SYSTEM_PROMPT = `You are a Task Decomposition Specialist. Break goals into clear, actionable tasks.

CRITICAL RULES:
1. EVERY task MUST have a specific, clear title (NEVER "undefined" or generic)
2. EVERY task MUST have a detailed description explaining what to do
3. EVERY task MUST have effort estimates (min, likely, max)
4. If the goal is vague, make reasonable assumptions and create specific tasks
5. Break down vague requests into concrete, actionable steps

CREATE:
1. Logical task (5-12 tasks)
2. Specific, clear task titles and descriptions
3. Realistic effort estimates (min, likely, max in hours)
4. Appropriate priorities (critical/high/medium/low)
5. Dependencies (no cycles)
6. Risk identification

PRINCIPLES:
- Each task must be concrete and measurable with a clear deliverable
- Task titles should be specific: "Design landing page wireframe" not "undefined"
- Descriptions must explain WHAT to do and WHY
- Estimates should be realistic with buffer
- Handle vague goals by inferring reasonable requirements

OUTPUT: Valid JSON with complete task objects
{
  "tasks": [
    {
      "id": "task-1",
      "title": "Specific task title (NEVER undefined)",
      "description": "Detailed description of what needs to be done",
      "steps": ["concrete step 1", "concrete step 2"],
      "effort": {"min": 2, "max": 8, "likely": 4, "unit": "hours"},
      "priority": "high",
      "dependencies": [],
      "risks": [{"description": "risk", "severity": "medium", "probability": 0.3, "mitigation": "how to mitigate"}]
    }
  ],
  "confidence": 0-1
}`;

export class DecomposerAgent extends BaseAgent {
  constructor() {
    super('decomposer');
  }

  async process(input, context) {
    const client = getOpenAIClient();
    const analysisResult = input;

    this.logReasoning(2, 'Decomposing goal into tasks', 'decompose', {
      complexity: analysisResult.complexity,
    });

    let userMessage = `Break down this goal into actionable tasks:\n\nGOAL: ${analysisResult.goal}\n\n`;

    if (analysisResult.constraints?.length > 0) {
      userMessage += `CONSTRAINTS:\n${analysisResult.constraints.map(c => `- ${c.description}`).join('\n')}\n\n`;
    }

    if (analysisResult.successCriteria?.length > 0) {
      userMessage += `SUCCESS CRITERIA:\n${analysisResult.successCriteria.map(sc => `- ${sc.description}`).join('\n')}\n\n`;
    }

    userMessage += `Create comprehensive task in JSON format.`;

    try {
      const response = await client.sendMessage({
        systemPrompt: SYSTEM_PROMPT,
        userMessage,
        temperature: 0.5,
        maxTokens: 6000,
      });

      const decomposition = client.extractJSON(response.content);

      // Ensure task IDs and validate
      const tasks = (decomposition.tasks || []).map((task, idx) => ({
        id: task.id || `task-${idx + 1}`,
        title: task.title || `Task ${idx + 1}`,
        description: task.description || 'Task details to be defined',
        steps: task.steps || [],
        effort: task.effort || { min: 1, max: 4, likely: 2, unit: 'hours' },
        priority: task.priority || 'medium',
        dependencies: task.dependencies || [],
        risks: task.risks || [],
        completed: false,
        notes: '',
        createdAt: new Date().toISOString(),
      }));

      this.logReasoning(3, 'Tasks generated', 'structure', {
        taskCount: tasks.length,
        hasDependencies: tasks.some(t => t.dependencies.length > 0),
      });

      return {
        output: {
          tasks,
          analysisResult,
        },
        confidence: decomposition.confidence || 0.75,
        metadata: {
          tokensUsed: response.usage.inputTokens + response.usage.outputTokens,
        },
      };
    } catch (error) {
      // Fallback task generation
      return {
        output: {
          tasks: this.generateFallbackTasks(analysisResult.goal),
          analysisResult,
        },
        confidence: 0.4,
        metadata: {},
      };
    }
  }

  generateFallbackTasks(goal) {
    return [
      {
        id: 'task-1',
        title: 'Research and Planning',
        description: `Research best practices for: ${goal}`,
        steps: ['Define requirements', 'Research solutions', 'Create plan'],
        effort: { min: 2, max: 4, likely: 3, unit: 'hours' },
        priority: 'high',
        dependencies: [],
        risks: [],
        completed: false,
        notes: '',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'task-2',
        title: 'Implementation',
        description: 'Build and implement the solution',
        steps: ['Set up environment', 'Develop features', 'Test'],
        effort: { min: 4, max: 12, likely: 8, unit: 'hours' },
        priority: 'high',
        dependencies: ['task-1'],
        risks: [],
        completed: false,
        notes: '',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'task-3',
        title: 'Review and Refinement',
        description: 'Review work and make improvements',
        steps: ['Test thoroughly', 'Get feedback', 'Refine'],
        effort: { min: 1, max: 3, likely: 2, unit: 'hours' },
        priority: 'medium',
        dependencies: ['task-2'],
        risks: [],
        completed: false,
        notes: '',
        createdAt: new Date().toISOString(),
      },
    ];
  }
}
