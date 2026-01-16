/**
 * Pipeline Orchestrator
 * Coordinates all agents in a multi-stage pipeline
 */

import { AnalyzerAgent } from '../agents/implementations/AnalyzerAgent.js';
import { DecomposerAgent } from '../agents/implementations/DecomposerAgent.js';
import { ValidatorAgent } from '../agents/implementations/ValidatorAgent.js';
import { RefinerAgent } from '../agents/implementations/RefinerAgent.js';
import { ExplainerAgent } from '../agents/implementations/ExplainerAgent.js';

export class PipelineOrchestrator {
  constructor() {
    this.agents = {
      analyzer: new AnalyzerAgent(),
      decomposer: new DecomposerAgent(),
      validator: new ValidatorAgent(),
      refiner: new RefinerAgent(),
      explainer: new ExplainerAgent(),
    };
  }

  async executePipeline(goal, metadata = {}) {
    const pipelineId = `pipeline-${Date.now()}`;
    const sessionId = metadata.sessionId || `session-${Date.now()}`;

    const execution = {
      id: pipelineId,
      sessionId,
      status: 'running',
      currentStage: 0,
      stages: [],
      finalOutput: null,
      quality: null,
      startedAt: new Date().toISOString(),
    };

    const context = {
      sessionId,
      pipelineId,
      goal,
      metadata,
      previousResults: {},
      userFeedback: [],
    };

    try {
      // Stage 1: Analysis
      console.log('🔍 Stage 1: Analyzing goal...');
      const analysisResult = await this.executeStage(
        1,
        'Analysis',
        'analyzer',
        { goal },
        context,
        execution
      );
      context.previousResults.analyzer = analysisResult.output;

      // Stage 2: Decomposition
      console.log('🔨 Stage 2: Decomposing into tasks...');
      const decompositionResult = await this.executeStage(
        2,
        'Decomposition',
        'decomposer',
        analysisResult.output,
        context,
        execution
      );
      context.previousResults.decomposer = decompositionResult.output;

      // Stage 3: Validation
      console.log('✅ Stage 3: Validating task ...');
      const validationResult = await this.executeStage(
        3,
        'Validation',
        'validator',
        decompositionResult.output,
        context,
        execution
      );
      context.previousResults.validator = validationResult.output;

      // Stage 4: Refinement (if needed)
      let refinementResult;
      const needsRefinement = validationResult.output.issues?.some(i => 
        i.severity === 'critical' || i.severity === 'high'
      ) || validationResult.output.quality?.overall < 0.75;

      if (needsRefinement) {
        console.log('🔄 Stage 4: Refining tasks...');
        refinementResult = await this.executeStage(
          4,
          'Refinement',
          'refiner',
          {
            tasks: decompositionResult.output.tasks,
            validationResult: validationResult.output,
            userFeedback: context.userFeedback,
          },
          context,
          execution
        );
        context.previousResults.refiner = refinementResult.output;

        // Re-validate after refinement
        if (!refinementResult.output.converged) {
          console.log('🔁 Re-validating refined tasks...');
          const revalidationResult = await this.executeStage(
            4.5,
            'Re-validation',
            'validator',
            {
              tasks: refinementResult.output.refinedTasks,
              analysisResult: analysisResult.output,
            },
            context,
            execution
          );
          context.previousResults.validator = revalidationResult.output;
        }
      } else {
        console.log('✨ Stage 4: Refinement skipped - quality sufficient');
      }

      // Stage 5: Explanation
      console.log('📖 Stage 5: Generating explanation...');
      const finalTasks = refinementResult?.output.refinedTasks || decompositionResult.output.tasks;
      const explanationResult = await this.executeStage(
        5,
        'Explanation',
        'explainer',
        {
          tasks: finalTasks,
          analysisResult: analysisResult.output,
          validationResult: context.previousResults.validator,
        },
        context,
        execution
      );
      context.previousResults.explainer = explanationResult.output;

      // Finalize execution
      execution.status = 'complete';
      execution.completedAt = new Date().toISOString();
      execution.finalOutput = {
        goal,
        tasks: finalTasks,
        analysis: analysisResult.output,
        validation: context.previousResults.validator,
        explanation: explanationResult.output,
      };
      execution.quality = context.previousResults.validator.quality;

      console.log(`✅ Pipeline complete! Generated ${finalTasks.length} tasks`);
      console.log(`📊 Quality: ${(execution.quality.overall * 100).toFixed(0)}%`);

      return execution;

    } catch (error) {
      console.error('❌ Pipeline execution failed:', error);
      execution.status = 'failed';
      execution.completedAt = new Date().toISOString();
      execution.error = error.message;
      throw error;
    }
  }

  async executeStage(stageNumber, stageName, agentType, input, context, execution) {
    const startTime = Date.now();

    const stageResult = {
      stage: stageNumber,
      name: stageName,
      agentType,
      status: 'running',
      output: null,
      reasoning: [],
      startedAt: new Date().toISOString(),
    };

    execution.stages.push(stageResult);
    execution.currentStage = stageNumber;

    try {
      const agent = this.agents[agentType];
      const result = await agent.execute(input, context);

      stageResult.status = result.success ? 'complete' : 'failed';
      stageResult.output = result.output;
      stageResult.reasoning = result.reasoning;
      stageResult.completedAt = new Date().toISOString();
      stageResult.durationMs = Date.now() - startTime;

      if (!result.success) {
        throw new Error(`${stageName} stage failed`);
      }

      return result;

    } catch (error) {
      stageResult.status = 'failed';
      stageResult.completedAt = new Date().toISOString();
      stageResult.durationMs = Date.now() - startTime;
      stageResult.error = error.message;
      throw error;
    }
  }

  async handleFeedback(pipelineId, feedback, currentExecution) {
    console.log('💬 Processing user feedback...');

    const context = {
      sessionId: currentExecution.sessionId,
      pipelineId,
      goal: currentExecution.finalOutput.goal,
      metadata: {},
      previousResults: {
        analyzer: currentExecution.finalOutput.analysis,
        validator: currentExecution.finalOutput.validation,
      },
      userFeedback: [feedback],
    };

    // Re-run refinement with feedback
    const refinementResult = await this.executeStage(
      6,
      'Feedback Refinement',
      'refiner',
      {
        tasks: currentExecution.finalOutput.tasks,
        validationResult: currentExecution.finalOutput.validation,
        userFeedback: [feedback],
      },
      context,
      currentExecution
    );

    // Re-validate
    const revalidationResult = await this.executeStage(
      7,
      'Re-validation',
      'validator',
      {
        tasks: refinementResult.output.refinedTasks,
        analysisResult: currentExecution.finalOutput.analysis,
      },
      context,
      currentExecution
    );

    // Update final output
    currentExecution.finalOutput.tasks = refinementResult.output.refinedTasks;
    currentExecution.finalOutput.validation = revalidationResult.output;
    currentExecution.quality = revalidationResult.output.quality;

    console.log('✅ Feedback incorporated!');

    return currentExecution;
  }
}
