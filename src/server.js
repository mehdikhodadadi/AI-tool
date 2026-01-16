/**
 * Agent-Driven Task Server
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { PipelineOrchestrator } from './orchestration/PipelineOrchestrator.js';
import { getStateStore } from './infrastructure/storage/StateStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Initialize services
const orchestrator = new PipelineOrchestrator();
const store = getStateStore();

// ============================================================================
// API ROUTES
// ============================================================================

/**
 * POST /api/v2/pipeline/create
 * Create new task via agent pipeline
 */
app.post('/api/v2/pipeline/create', async (req, res) => {
  try {
    const { goal, metadata = {} } = req.body;

    if (!goal || goal.trim().length === 0) {
      return res.status(400).json({ error: 'Goal is required' });
    }

    console.log(`\n🚀 Starting agent pipeline for goal: "${goal}"`);

    // Create session
    const sessionId = `session-${Date.now()}`;
    const session = {
      id: sessionId,
      goal,
      metadata,
      pipelineExecutions: [],
      currentTasks: [],
      feedback: [],
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    store.saveSession(session);

    // Execute pipeline
    const execution = await orchestrator.executePipeline(goal, { ...metadata, sessionId });

    // Update session with results
    session.pipelineExecutions.push(execution.id);
    session.currentTasks = execution.finalOutput.tasks;
    store.saveSession(session);
    store.savePipeline(execution);

    res.json({
      sessionId,
      pipelineId: execution.id,
      status: execution.status,
      tasks: execution.finalOutput.tasks,
      analysis: execution.finalOutput.analysis,
      validation: execution.finalOutput.validation,
      explanation: execution.finalOutput.explanation,
      quality: execution.quality,
      stages: execution.stages.map(s => ({
        stage: s.stage,
        name: s.name,
        status: s.status,
        durationMs: s.durationMs,
      })),
    });

  } catch (error) {
    console.error('Pipeline creation error:', error);
    res.status(500).json({
      error: 'Failed to create task',
      message: error.message,
    });
  }
});

/**
 * GET /api/v2/session/:sessionId
 * Get session details
 */
app.get('/api/v2/session/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = store.getSession(sessionId);

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(session);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve session' });
  }
});

/**
 * GET /api/v2/pipeline/:pipelineId
 * Get pipeline execution details
 */
app.get('/api/v2/pipeline/:pipelineId', (req, res) => {
  try {
    const { pipelineId } = req.params;
    const pipeline = store.getPipeline(pipelineId);

    if (!pipeline) {
      return res.status(404).json({ error: 'Pipeline not found' });
    }

    res.json(pipeline);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve pipeline' });
  }
});

/**
 * POST /api/v2/pipeline/:pipelineId/feedback
 * Submit user feedback for refinement
 */
app.post('/api/v2/pipeline/:pipelineId/feedback', async (req, res) => {
  try {
    const { pipelineId } = req.params;
    const { feedback } = req.body;

    if (!feedback || feedback.trim().length === 0) {
      return res.status(400).json({ error: 'Feedback is required' });
    }

    const pipeline = store.getPipeline(pipelineId);
    if (!pipeline) {
      return res.status(404).json({ error: 'Pipeline not found' });
    }

    const session = store.getSession(pipeline.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    console.log(`\n💬 Processing feedback for pipeline ${pipelineId}`);

    const feedbackObj = {
      type: 'correction',
      content: feedback,
    };

    // Add feedback to session
    store.addFeedback(session.id, feedbackObj);

    // Process feedback through pipeline
    const updatedExecution = await orchestrator.handleFeedback(
      pipelineId,
      feedbackObj,
      pipeline
    );

    // Update storage
    session.currentTasks = updatedExecution.finalOutput.tasks;
    store.saveSession(session);
    store.savePipeline(updatedExecution);

    res.json({
      tasks: updatedExecution.finalOutput.tasks,
      validation: updatedExecution.finalOutput.validation,
      quality: updatedExecution.quality,
      stages: updatedExecution.stages.slice(-2), // Return last 2 stages (refinement + validation)
    });

  } catch (error) {
    console.error('Feedback processing error:', error);
    res.status(500).json({
      error: 'Failed to process feedback',
      message: error.message,
    });
  }
});

/**
 * PATCH /api/v2/session/:sessionId/task/:taskId
 * Update task (mark complete, add notes)
 */
app.patch('/api/v2/session/:sessionId/task/:taskId', (req, res) => {
  try {
    const { sessionId, taskId } = req.params;
    const updates = req.body;

    const updatedTask = store.updateTask(sessionId, taskId, updates);

    if (!updatedTask) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update task' });
  }
});

/**
 * GET /api/v2/stats
 * Get system statistics
 */
app.get('/api/v2/stats', (req, res) => {
  try {
    const stats = store.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

/**
 * GET /api/health
 * Health check
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    agentsDriven: true,
  });
});

// ============================================================================
// SERVE FRONTEND
// ============================================================================

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║        🤖 Agent-Driven Task System               ║
║                      Version 2.0                           ║
║                                                            ║
║  🚀 Server running on http://localhost:${PORT}               ║
║  📡 API ready at http://localhost:${PORT}/api/v2              ║
║  🔑 Using: OpenAI GPT-4                                    ║
║                                                            ║
║  Agents:                                                   ║
║  ✅ Analyzer    - Goal understanding                       ║
║  ✅ Decomposer  - Task breakdown                           ║
║  ✅ Validator   - Quality assurance                        ║
║  ✅ Refiner     - Iterative improvement                    ║
║  ✅ Explainer   - Reasoning explanation                    ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
  `);
});

export { app, orchestrator, store };
