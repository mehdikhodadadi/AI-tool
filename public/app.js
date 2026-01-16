/**
 * Agent-Driven Task - Frontend Application
 */

// State management
const state = {
  currentSessionId: null,
  currentPipelineId: null,
  tasks: [],
  analysis: null,
  validation: null,
  explanation: null,
  filter: 'all',
};

// DOM Elements
const screens = {
  welcome: document.getElementById('welcome-screen'),
  pipeline: document.getElementById('pipeline-screen'),
  results: document.getElementById('results-screen'),
};

const goalForm = document.getElementById('goal-form');
const feedbackForm = document.getElementById('feedback-form');
const tasksList = document.getElementById('tasks-list');
const pipelineStages = document.getElementById('pipeline-stages');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  checkUrlParams();
});

function setupEventListeners() {
  goalForm.addEventListener('submit', handleGoalSubmit);
  feedbackForm?.addEventListener('submit', handleFeedbackSubmit);
  
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => handleFilter(e.target.dataset.filter));
  });
  
  document.getElementById('start-over-btn')?.addEventListener('click', () => {
    window.location.href = '/';
  });

  // Modal
  const modal = document.getElementById('task-modal');
  const closeBtn = document.querySelector('.close');
  closeBtn?.addEventListener('click', () => {
    modal.classList.remove('active');
  });
  
  window.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('active');
    }
  });
}

function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('session');
  
  if (sessionId) {
    loadSession(sessionId);
  }
}

// API Functions
async function handleGoalSubmit(e) {
  e.preventDefault();
  
  const goal = document.getElementById('goal-input').value.trim();
  const timeframe = document.getElementById('timeframe').value.trim();
  const expertise = document.getElementById('expertise').value;
  
  if (!goal) return;
  
  const metadata = {};
  if (timeframe) metadata.timeframe = timeframe;
  if (expertise) metadata.expertiseLevel = expertise;
  
  showScreen('pipeline');
  showPipelineProgress();
  
  try {
    const response = await fetch('/api/v2/pipeline/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal, metadata }),
    });
    
    if (!response.ok) throw new Error('Failed to create pipeline');
    
    const data = await response.json();
    
    state.currentSessionId = data.sessionId;
    state.currentPipelineId = data.pipelineId;
    state.tasks = data.tasks;
    state.analysis = data.analysis;
    state.validation = data.validation;
    state.explanation = data.explanation;
    
    // Update URL
    window.history.pushState({}, '', `?session=${data.sessionId}`);
    
    displayPipelineResults(data);
    
  } catch (error) {
    console.error('Error:', error);
    alert('Failed to generate plan. Please try again.');
    showScreen('welcome');
  }
}

async function handleFeedbackSubmit(e) {
  e.preventDefault();
  
  const feedback = document.getElementById('feedback-input').value.trim();
  if (!feedback) return;
  
  const submitBtn = e.target.querySelector('button');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Processing...';
  
  try {
    const response = await fetch(`/api/v2/pipeline/${state.currentPipelineId}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feedback }),
    });
    
    if (!response.ok) throw new Error('Failed to process feedback');
    
    const data = await response.json();
    
    state.tasks = data.tasks;
    state.validation = data.validation;
    
    renderTasks();
    updateQualityMetrics(data.quality);
    
    document.getElementById('feedback-input').value = '';
    alert('✅ Plan refined successfully!');
    
  } catch (error) {
    console.error('Error:', error);
    alert('Failed to process feedback. Please try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send to Refiner Agent';
  }
}

async function loadSession(sessionId) {
  try {
    const response = await fetch(`/api/v2/session/${sessionId}`);
    if (!response.ok) throw new Error('Session not found');
    
    const session = await response.json();
    
    state.currentSessionId = session.id;
    state.tasks = session.currentTasks;
    
    // Get latest pipeline
    if (session.pipelineExecutions.length > 0) {
      const pipelineId = session.pipelineExecutions[session.pipelineExecutions.length - 1];
      const pipelineRes = await fetch(`/api/v2/pipeline/${pipelineId}`);
      const pipeline = await pipelineRes.json();
      
      state.currentPipelineId = pipelineId;
      state.analysis = pipeline.finalOutput.analysis;
      state.validation = pipeline.finalOutput.validation;
      state.explanation = pipeline.finalOutput.explanation;
      
      displayPipelineResults({
        ...pipeline.finalOutput,
        quality: pipeline.quality,
        stages: pipeline.stages,
      });
    }
  } catch (error) {
    console.error('Error loading session:', error);
    showScreen('welcome');
  }
}

async function toggleTask(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  
  task.completed = !task.completed;
  
  try {
    await fetch(`/api/v2/session/${state.currentSessionId}/task/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: task.completed }),
    });
    
    renderTasks();
  } catch (error) {
    console.error('Error updating task:', error);
    task.completed = !task.completed; // Revert
  }
}

// Display Functions
function showScreen(screenName) {
  Object.values(screens).forEach(screen => screen.classList.remove('active'));
  screens[screenName]?.classList.add('active');
}

function showPipelineProgress() {
  const stages = [
    { icon: '🔍', name: 'Analysis', agent: 'Analyzer Agent' },
    { icon: '🔨', name: 'Decomposition', agent: 'Decomposer Agent' },
    { icon: '✅', name: 'Validation', agent: 'Validator Agent' },
    { icon: '🔄', name: 'Refinement', agent: 'Refiner Agent' },
    { icon: '📖', name: 'Explanation', agent: 'Explainer Agent' },
  ];
  
  pipelineStages.innerHTML = stages.map((stage, idx) => `
    <div class="pipeline-stage ${idx === 0 ? 'active' : ''}" id="stage-${idx}">
      <div class="stage-icon">${stage.icon}</div>
      <div class="stage-content">
        <div class="stage-name">${stage.name}</div>
        <div class="stage-status">${stage.agent}</div>
      </div>
    </div>
  `).join('');
  
  // Simulate stage progression
  let currentStage = 0;
  const interval = setInterval(() => {
    if (currentStage < stages.length) {
      document.getElementById(`stage-${currentStage}`)?.classList.add('complete');
      currentStage++;
      if (currentStage < stages.length) {
        document.getElementById(`stage-${currentStage}`)?.classList.add('active');
      }
    } else {
      clearInterval(interval);
    }
  }, 800);
}

function displayPipelineResults(data) {
  showScreen('results');
  
  updateQualityMetrics(data.quality);
  renderExplanation(data.explanation || state.explanation);
  renderTasks();
}

function updateQualityMetrics(quality) {
  if (!quality) return;
  
  const metricsCard = document.getElementById('quality-metrics');
  metricsCard.innerHTML = `
    <h3>Quality Assessment</h3>
    <div class="metrics-grid">
      <div class="metric">
        <div class="metric-value">${Math.round(quality.completeness * 100)}%</div>
        <div class="metric-label">Completeness</div>
      </div>
      <div class="metric">
        <div class="metric-value">${Math.round(quality.feasibility * 100)}%</div>
        <div class="metric-label">Feasibility</div>
      </div>
      <div class="metric">
        <div class="metric-value">${Math.round(quality.clarity * 100)}%</div>
        <div class="metric-label">Clarity</div>
      </div>
      <div class="metric">
        <div class="metric-value">${Math.round(quality.overall * 100)}%</div>
        <div class="metric-label">Overall</div>
      </div>
    </div>
  `;
}

function renderExplanation(explanation) {
  if (!explanation) return;
  
  const explanationSection = document.getElementById('explanation-section');
  explanationSection.innerHTML = `
    <h3>🤖 AI Agent Insights</h3>
    <p style="margin-bottom: 1.5rem;">${explanation.summary}</p>
    
    ${explanation.keyInsights?.length > 0 ? `
      <div>
        ${explanation.keyInsights.map(insight => `
          <div class="insight">
            <strong>${insight.insight}</strong>
            <div>${insight.reasoning}</div>
          </div>
        `).join('')}
      </div>
    ` : ''}
    
    ${explanation.recommendations?.length > 0 ? `
      <div>
        <strong style="display: block; margin-top: 1rem; margin-bottom: 0.5rem;">Recommendations:</strong>
        <ul style="padding-left: 1.5rem;">
          ${explanation.recommendations.map(rec => `<li>${rec}</li>`).join('')}
        </ul>
      </div>
    ` : ''}
  `;
}

function renderTasks() {
  let filtered = state.tasks;
  
  if (state.filter === 'high') {
    filtered = state.tasks.filter(t => t.priority === 'high' || t.priority === 'critical');
  } else if (state.filter === 'incomplete') {
    filtered = state.tasks.filter(t => !t.completed);
  }
  
  tasksList.innerHTML = filtered.map(task => `
    <div class="task-card priority-${task.priority} ${task.completed ? 'completed' : ''}" data-task-id="${task.id}">
      <div class="task-header">
        <input 
          type="checkbox" 
          class="task-checkbox" 
          ${task.completed ? 'checked' : ''}
          onchange="toggleTask('${task.id}')"
        >
        <div class="task-content">
          <div class="task-title">${task.title}</div>
          <div class="task-description">${task.description}</div>
          <div class="task-meta">
            <span class="task-badge badge-priority">
              ${getPriorityIcon(task.priority)} ${task.priority}
            </span>
            <span class="task-badge badge-effort">
              ⏱️ ${task.effort?.likely || task.effort?.max || 'TBD'} ${task.effort?.unit || 'hours'}
            </span>
            ${task.dependencies?.length > 0 ? `
              <span class="task-badge">
                🔗 ${task.dependencies.length} dependencies
              </span>
            ` : ''}
          </div>
        </div>
      </div>
    </div>
  `).join('');
  
  // Add click handlers
  document.querySelectorAll('.task-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.type !== 'checkbox') {
        const taskId = card.dataset.taskId;
        showTaskDetails(taskId);
      }
    });
  });
}

function handleFilter(filter) {
  state.filter = filter;
  
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });
  
  renderTasks();
}

function showTaskDetails(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  
  const modal = document.getElementById('task-modal');
  const modalBody = document.getElementById('modal-body');
  
  modalBody.innerHTML = `
    <h2>${task.title}</h2>
    <p style="color: var(--gray-600); margin-bottom: 1.5rem;">${task.description}</p>
    
    ${task.steps?.length > 0 ? `
      <div style="margin-bottom: 1.5rem;">
        <strong>Steps:</strong>
        <ol style="padding-left: 1.5rem; margin-top: 0.5rem;">
          ${task.steps.map(step => `<li>${step}</li>`).join('')}
        </ol>
      </div>
    ` : ''}
    
    <div style="margin-bottom: 1rem;">
      <strong>Effort Estimate:</strong> ${task.effort?.min || 1}-${task.effort?.max || 4} ${task.effort?.unit || 'hours'} (likely ${task.effort?.likely || task.effort?.max || 2})
    </div>
    
    <div style="margin-bottom: 1rem;">
      <strong>Priority:</strong> ${getPriorityIcon(task.priority)} ${task.priority}
    </div>
    
    ${task.risks?.length > 0 ? `
      <div style="margin-bottom: 1.5rem;">
        <strong>Risks:</strong>
        ${task.risks.map(risk => `
          <div style="background: var(--gray-50); padding: 1rem; border-radius: 8px; margin-top: 0.5rem;">
            <div style="color: var(--danger); font-weight: 600;">${risk.description}</div>
            <div style="font-size: 0.9rem; color: var(--gray-600); margin-top: 0.25rem;">
              Mitigation: ${risk.mitigation}
            </div>
          </div>
        `).join('')}
      </div>
    ` : ''}
    
    ${task.dependencies?.length > 0 ? `
      <div>
        <strong>Dependencies:</strong>
        <div style="margin-top: 0.5rem;">
          ${task.dependencies.map(depId => {
            const depTask = state.tasks.find(t => t.id === depId);
            return depTask ? `<div>• ${depTask.title}</div>` : '';
          }).join('')}
        </div>
      </div>
    ` : ''}
  `;
  
  modal.classList.add('active');
}

function getPriorityIcon(priority) {
  const icons = {
    critical: '🔴',
    high: '🟠',
    medium: '🟡',
    low: '🟢',
  };
  return icons[priority] || '⚪';
}

// Make functions globally accessible
window.toggleTask = toggleTask;
window.handleFilter = handleFilter;
