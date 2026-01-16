/**
 * State Store
 * Simple in-memory storage for sessions and pipeline executions
 * Can be upgraded to SQLite/PostgreSQL for production
 */

export class StateStore {
  constructor() {
    this.sessions = new Map();
    this.pipelines = new Map();
  }

  // Session management
  saveSession(session) {
    this.sessions.set(session.id, {
      ...session,
      updatedAt: new Date().toISOString(),
    });
    return session;
  }

  getSession(sessionId) {
    return this.sessions.get(sessionId);
  }

  getAllSessions() {
    return Array.from(this.sessions.values());
  }

  deleteSession(sessionId) {
    return this.sessions.delete(sessionId);
  }

  // Pipeline management
  savePipeline(pipeline) {
    this.pipelines.set(pipeline.id, pipeline);
    return pipeline;
  }

  getPipeline(pipelineId) {
    return this.pipelines.get(pipelineId);
  }

  getPipelinesBySession(sessionId) {
    return Array.from(this.pipelines.values())
      .filter(p => p.sessionId === sessionId);
  }

  // Task management
  updateTask(sessionId, taskId, updates) {
    const session = this.getSession(sessionId);
    if (!session) return null;

    const taskIndex = session.currentTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return null;

    session.currentTasks[taskIndex] = {
      ...session.currentTasks[taskIndex],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    this.saveSession(session);
    return session.currentTasks[taskIndex];
  }

  // Feedback management
  addFeedback(sessionId, feedback) {
    const session = this.getSession(sessionId);
    if (!session) return null;

    session.feedback.push({
      ...feedback,
      id: `feedback-${Date.now()}`,
      timestamp: new Date().toISOString(),
    });

    this.saveSession(session);
    return feedback;
  }

  // Stats
  getStats() {
    return {
      totalSessions: this.sessions.size,
      totalPipelines: this.pipelines.size,
      activeSessions: Array.from(this.sessions.values()).filter(s => s.status === 'active').length,
    };
  }
}

// Singleton instance
let store = null;

export function getStateStore() {
  if (!store) {
    store = new StateStore();
  }
  return store;
}
