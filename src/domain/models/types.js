/**
 * Complete Type System for Agent-Driven Task
 */

// ============================================================================
// BASE TYPES
// ============================================================================

export type AgentType = 'analyzer' | 'decomposer' | 'validator' | 'refiner' | 'explainer';
export type AgentStatus = 'idle' | 'thinking' | 'complete' | 'failed';
export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low';

// ============================================================================
// AGENT CORE
// ============================================================================

export interface AgentResult {
  success: boolean;
  output: any;
  reasoning: ReasoningStep[];
  confidence: number;
  metadata: {
    tokensUsed?: number;
    latencyMs: number;
    model?: string;
  };
  requiresUserInput: boolean;
  clarifyingQuestions?: ClarifyingQuestion[];
}

export interface ReasoningStep {
  step: number;
  thought: string;
  action: string;
  result: any;
  confidence: number;
  timestamp: string;
}

export interface ClarifyingQuestion {
  id: string;
  question: string;
  context: string;
  importance: 'critical' | 'high' | 'medium' | 'low';
  suggestedAnswers?: string[];
}

export interface ExecutionContext {
  sessionId: string;
  pipelineId: string;
  goal: string;
  metadata?: Record<string, any>;
  previousResults: Record<AgentType, any>;
  userFeedback: UserFeedback[];
}

export interface UserFeedback {
  id: string;
  type: 'clarification' | 'correction' | 'preference';
  content: string;
  timestamp: string;
}

// ============================================================================
// DOMAIN MODELS
// ============================================================================

export interface Task {
  id: string;
  title: string;
  description: string;
  steps?: string[];
  effort: {
    min: number;
    max: number;
    likely: number;
    unit: 'hours' | 'days';
  };
  priority: Priority;
  dependencies: string[];
  risks: Risk[];
  completed: boolean;
  notes: string;
  createdAt: string;
}

export interface Risk {
  id: string;
  description: string;
  severity: RiskSeverity;
  probability: number;
  mitigation: string;
}

export interface ValidationIssue {
  id: string;
  severity: RiskSeverity;
  category: 'dependency' | 'feasibility' | 'clarity' | 'scope';
  description: string;
  affectedTasks: string[];
  recommendation: string;
}

export interface QualityMetrics {
  completeness: number;
  feasibility: number;
  clarity: number;
  riskLevel: number;
  overall: number;
}

// ============================================================================
// PIPELINE
// ============================================================================

export interface PipelineExecution {
  id: string;
  sessionId: string;
  status: 'pending' | 'running' | 'complete' | 'failed';
  currentStage: number;
  stages: StageResult[];
  finalOutput: any;
  quality: QualityMetrics;
  startedAt: string;
  completedAt?: string;
}

export interface StageResult {
  stage: number;
  name: string;
  agentType: AgentType;
  status: 'pending' | 'running' | 'complete' | 'failed';
  output: any;
  reasoning: ReasoningStep[];
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
}

// ============================================================================
// SESSION
// ============================================================================

export interface Session {
  id: string;
  goal: string;
  metadata: Record<string, any>;
  pipelineExecutions: PipelineExecution[];
  currentTasks: Task[];
  feedback: UserFeedback[];
  status: 'active' | 'completed';
  createdAt: string;
  updatedAt: string;
}
