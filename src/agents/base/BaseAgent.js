/**
 * Base Agent Class
 * All agents extend this to ensure consistent behavior
 */

export class BaseAgent {
  constructor(type) {
    this.type = type;
    this.id = `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    this.reasoning = [];
  }

  async execute(input, context) {
    const startTime = Date.now();
    this.reasoning = [];

    try {
      this.logReasoning(0, 'Starting execution', 'initialize', { input });

      // Validate input
      const validation = await this.validateInput(input, context);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      this.logReasoning(1, 'Input validated', 'validate', { valid: true });

      // Execute agent-specific logic
      const result = await this.process(input, context);

      this.logReasoning(this.reasoning.length, 'Execution complete', 'finalize', result);

      return {
        success: true,
        output: result.output,
        reasoning: this.reasoning,
        confidence: result.confidence || 0.8,
        metadata: {
          ...result.metadata,
          latencyMs: Date.now() - startTime,
        },
        requiresUserInput: result.requiresUserInput || false,
        clarifyingQuestions: result.clarifyingQuestions || [],
      };
    } catch (error) {
      console.error(`${this.type} agent error:`, error);
      this.logReasoning(this.reasoning.length, 'Execution failed', 'error', { error: error.message });

      return {
        success: false,
        output: null,
        reasoning: this.reasoning,
        confidence: 0,
        metadata: {
          latencyMs: Date.now() - startTime,
          error: error.message,
        },
        requiresUserInput: true,
      };
    }
  }

  async validateInput(input, context) {
    if (!input) {
      return { valid: false, error: 'Input is required' };
    }
    return { valid: true };
  }

  logReasoning(step, thought, action, result) {
    this.reasoning.push({
      step,
      thought,
      action,
      result,
      confidence: 0.8,
      timestamp: new Date().toISOString(),
    });
  }

  calculateConfidence(factors) {
    const values = Object.values(factors);
    if (values.length === 0) return 0.5;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    return Math.max(0, Math.min(1, avg));
  }

  // Must be implemented by subclasses
  async process(input, context) {
    throw new Error('process() must be implemented by subclass');
  }
}
