/**
 * Validator Agent
 * Finds problems before users encounter them
 */

import { BaseAgent } from '../base/BaseAgent.js';
import { getOpenAIClient } from '../../infrastructure/llm/OpenAIClient.js';

const SYSTEM_PROMPT = `You are a Critical Validation Specialist. Find problems BEFORE users encounter them.

VALIDATE:
1. Task feasibility (can these be done?)
2. Dependencies (logical order, no cycles)
3. Risks (technical, timeline, scope)
4. Resource conflicts
5. Unrealistic expectations

OUTPUT: JSON format
{
  "isValid": true|false,
  "issues": [
    {
      "severity": "critical|high|medium|low",
      "category": "dependency|feasibility|clarity|scope",
      "description": "What's wrong",
      "affectedTasks": ["task-1"],
      "recommendation": "How to fix"
    }
  ],
  "suggestions": [
    {
      "description": "Improvement suggestion",
      "impact": "high|medium|low",
      "effort": "low|medium|high"
    }
  ],
  "quality": {
    "completeness": 0-1,
    "feasibility": 0-1,
    "clarity": 0-1,
    "riskLevel": 0-1
  },
  "confidence": 0-1
}`;

export class ValidatorAgent extends BaseAgent {
  constructor() {
    super('validator');
  }

  async process(input, context) {
    const client = getOpenAIClient();
    const { tasks, analysisResult } = input;

    this.logReasoning(2, 'Validating task', 'validate', {
      taskCount: tasks.length,
    });

    // Check for dependency cycles
    const hasCycles = this.detectCycles(tasks);
    if (hasCycles) {
      this.logReasoning(3, 'Dependency cycle detected', 'check', { hasCycles: true });
    }

    let userMessage = `Validate this task :\n\nGOAL: ${analysisResult.goal}\n\nTASKS:\n`;
    tasks.forEach((task, idx) => {
      userMessage += `\n${idx + 1}. ${task.title}`;
      userMessage += `\n   Effort: ${task.effort.likely} ${task.effort.unit}`;
      userMessage += `\n   Priority: ${task.priority}`;
      if (task.dependencies.length > 0) {
        userMessage += `\n   Dependencies: ${task.dependencies.join(', ')}`;
      }
    });

    userMessage += `\n\nPerform thorough validation. Look for problems and suggest improvements.`;

    try {
      const response = await client.sendMessage({
        systemPrompt: SYSTEM_PROMPT,
        userMessage,
        temperature: 0.4,
      });

      const validation = client.extractJSON(response.content);

      // Add cycle detection to issues if found
      if (hasCycles) {
        validation.issues = validation.issues || [];
        validation.issues.unshift({
          severity: 'critical',
          category: 'dependency',
          description: 'Circular dependency detected - tasks cannot be completed in any order',
          affectedTasks: [],
          recommendation: 'Review and break the circular dependency chain',
        });
      }

      const quality = validation.quality || {};
      const overallQuality = this.calculateOverallQuality(quality);

      this.logReasoning(3, 'Validation complete', 'analyze', {
        issuesFound: validation.issues?.length || 0,
        overallQuality,
      });

      return {
        output: {
          isValid: validation.isValid && !hasCycles,
          issues: validation.issues || [],
          suggestions: validation.suggestions || [],
          quality: {
            completeness: quality.completeness || 0.7,
            feasibility: quality.feasibility || 0.7,
            clarity: quality.clarity || 0.7,
            riskLevel: quality.riskLevel || 0.5,
            overall: overallQuality,
          },
        },
        confidence: validation.confidence || 0.7,
        metadata: {
          tokensUsed: response.usage.inputTokens + response.usage.outputTokens,
        },
      };
    } catch (error) {
      // Basic validation fallback
      return {
        output: {
          isValid: !hasCycles && tasks.length > 0,
          issues: hasCycles ? [{
            severity: 'critical',
            category: 'dependency',
            description: 'Circular dependency detected',
            affectedTasks: [],
            recommendation: 'Review dependencies',
          }] : [],
          suggestions: [],
          quality: {
            completeness: 0.6,
            feasibility: 0.6,
            clarity: 0.6,
            riskLevel: 0.5,
            overall: 0.6,
          },
        },
        confidence: 0.4,
        metadata: {},
      };
    }
  }

  detectCycles(tasks) {
    const graph = new Map();
    tasks.forEach(task => {
      graph.set(task.id, task.dependencies || []);
    });

    const visited = new Set();
    const recStack = new Set();

    const hasCycle = (node) => {
      if (!visited.has(node)) {
        visited.add(node);
        recStack.add(node);

        const neighbors = graph.get(node) || [];
        for (const neighbor of neighbors) {
          if (!visited.has(neighbor) && hasCycle(neighbor)) {
            return true;
          } else if (recStack.has(neighbor)) {
            return true;
          }
        }
      }
      recStack.delete(node);
      return false;
    };

    for (const taskId of graph.keys()) {
      if (hasCycle(taskId)) {
        return true;
      }
    }
    return false;
  }

  calculateOverallQuality(quality) {
    const scores = [
      quality.completeness || 0.7,
      quality.feasibility || 0.7,
      quality.clarity || 0.7,
      1 - (quality.riskLevel || 0.5), // Lower risk is better
    ];
    return scores.reduce((a, b) => a + b, 0) / scores.length;
  }
}
