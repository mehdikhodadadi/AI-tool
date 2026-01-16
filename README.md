# Agent-Driven Task

5 specialized AI agents working together to break down any goal into validated, actionable tasks.

## 🚀 Quick Start

### Option 1: Docker (Recommended)

```bash
# 1. Create .env file with your OpenAI API key
echo "OPENAI_API_KEY=sk-your-key-here" > .env

# 2. Run with Docker
docker compose up -d

# 3. Check logs
docker compose logs -f
```

### Option 2: Local Node.js

```bash
npm install
echo "OPENAI_API_KEY=sk-your-key-here" > .env
npm start
```

**Open:** http://localhost:3000

---

## 🤖 What Makes This Agent-Driven?

**Traditional AI:** User → Single AI call → Result ❌

**This System:** User → 5 Specialized Agents → Validated Result ✅

### The 5 Agents

1. **🔍 Analyzer** - Extracts constraints, assumptions, success criteria
2. **🔨 Decomposer** - Creates tasks with dependencies and effort estimates
3. **✅ Validator** - Checks quality, detects circular dependencies (graph algorithm)
4. **🔄 Refiner** - Improves based on validation (iterates until quality ≥ 75%)
5. **📖 Explainer** - Provides transparent reasoning and recommendations

### Pipeline Flow

```
User Goal
    ↓
Analyzer Agent → constraints, assumptions
    ↓
Decomposer Agent → tasks with dependencies
    ↓
Validator Agent → quality check (85%+ typical)
    ↓
[If quality < 75% OR critical issues]
    ↓
Refiner Agent → fixes and improves
    ↓
Re-validate → repeat until quality threshold met
    ↓
Explainer Agent → reasoning and insights
    ↓
Final Output: Validated Tasks + Quality Metrics + Explanation
```

---

## 🎯 Example Goals (Works for Anything!)

**Software Development:**
- "Build a personal finance tracker web app"
- "Create a REST API for a blog platform"
- "Implement OAuth authentication system"

**Business:**
- "Launch new product in European market"
- "Create content marketing strategy for Q2"

**Data Science:**
- "Build ML model for customer churn prediction"
- "Create real-time analytics data pipeline"

**DevOps:**
- "Set up CI/CD pipeline with GitHub Actions"
- "Migrate infrastructure to Kubernetes"

**Personal:**
- "Plan a 2-week trip to Japan"
- "Learn machine learning in 3 months"

---

## 🐳 Docker Commands

```bash
# Start (detached)
docker compose up -d

# View logs
docker compose logs -f

# Stop
docker compose down

# Rebuild
docker compose up --build

# Check status
docker compose ps

# Check health
curl http://localhost:3000/api/health
```

### Windows Users

**Create .env file in PowerShell:**
```powershell
@"
OPENAI_API_KEY=sk-your-key-here
"@ | Out-File -FilePath .env -Encoding UTF8
```

**Or create manually:**
1. Create file named `.env` (no extension)
2. Add: `OPENAI_API_KEY=sk-your-key-here`

---

## 📡 API Endpoints

```bash
# Create task
POST /api/v2/pipeline/create
{
  "goal": "Build a todo app",
  "metadata": {
    "timeframe": "1 week",
    "expertiseLevel": "intermediate"
  }
}

# Submit feedback for refinement
POST /api/v2/pipeline/:id/feedback
{
  "feedback": "Add more testing tasks"
}

# Get session
GET /api/v2/session/:sessionId

# Update task
PATCH /api/v2/session/:sessionId/task/:taskId
{
  "completed": true
}
```

---

## 🎨 Key Features

✅ **Multi-agent collaboration** - Agents pass context to each other  
✅ **Automatic validation** - Detects circular dependencies using DFS algorithm  
✅ **Quality gates** - Refines until quality score ≥ 75%  
✅ **Transparent reasoning** - See exactly why decisions were made  
✅ **User feedback loop** - Refine plans with natural language  
✅ **Quality metrics** - Completeness, Feasibility, Clarity, Risk (0-100%)

---

## 📊 How It Works

### Each Agent Logs Its Reasoning

Every agent creates reasoning traces:
```javascript
{
  step: 2,
  thought: "Analyzing goal constraints",
  action: "extract",
  result: { constraints: 3 },
  confidence: 0.85,
  timestamp: "2024-01-16T12:00:00Z"
}
```

### Quality Metrics Calculated

After decomposition, validator calculates:
- **Completeness** (0-100%): Are all aspects covered?
- **Feasibility** (0-100%): Can this realistically be done?
- **Clarity** (0-100%): Are tasks well-defined?
- **Risk Level** (0-100%): How risky is this plan?

### Automatic Refinement

If quality < 75% or critical issues found:
1. Refiner agent activates
2. Addresses specific issues
3. Re-validates
4. Repeats until quality threshold met

---

## 📁 Project Structure

```
src/
├── agents/
│   ├── base/BaseAgent.js                    # Shared agent functionality
│   └── implementations/
│       ├── AnalyzerAgent.js                 # Goal analysis
│       ├── DecomposerAgent.js               # Task breakdown
│       ├── ValidatorAgent.js                # Quality validation
│       ├── RefinerAgent.js                  # Iterative improvement
│       └── ExplainerAgent.js                # Reasoning explanation
├── orchestration/
│   └── PipelineOrchestrator.js              # Coordinates all agents
├── infrastructure/
│   ├── llm/OpenAIClient.js                  # OpenAI API wrapper
│   └── storage/StateStore.js                # Session management
└── server.js                                # Express server

public/
├── index.html                               # Modern UI
├── styles.css                               # Styling
└── app.js                                   # Frontend logic
```

---

## 🔧 Environment Variables

```bash
OPENAI_API_KEY=sk-your-openai-api-key-here
PORT=3000
NODE_ENV=production
```

---

## 💰 Cost Estimate

Using OpenAI GPT-4o:
- **Per pipeline:** $0.02-0.08
- **5-9 API calls** per session
- **~15k-25k tokens** total

Very reasonable for the intelligence provided!

---

## 🚢 Deployment

### Deploy Anywhere Docker Runs

**VPS/Server:**
```bash
scp -r . user@server:/app/
ssh user@server
cd /app
docker compose up -d
```

**Cloud Platforms:**
- AWS ECS / Fargate
- Google Cloud Run
- DigitalOcean App Platform
- Azure Container Instances
- Render
- Railway

**Kubernetes:**
```bash
kubectl create secret generic openai-key --from-literal=key=sk-xxx
kubectl apply -f k8s/deployment.yaml
```

---

## 🐛 Troubleshooting

### Port already in use
```bash
# Stop other services
docker compose down

# Or change port in docker-compose.yml
ports:
  - "8080:3000"
```

### API key not working
```bash
# Verify .env file exists
cat .env

# Should show: OPENAI_API_KEY=sk-...
```

### Container won't start
```bash
# Check logs
docker compose logs

# Rebuild
docker compose up --build --force-recreate
```

### Changes not reflecting
```bash
# Rebuild without cache
docker compose build --no-cache
docker compose up
```

---

## 🎓 Tech Stack

- **Backend:** Node.js 18 + Express
- **AI:** OpenAI GPT-4o
- **Frontend:** Vanilla JavaScript (no framework)
- **Container:** Docker with Alpine Linux
- **Storage:** In-memory (upgradable to SQLite/PostgreSQL)

---

## ⚡ Performance

**Typical execution:** 15-30 seconds for standard goals  
**Complex goals:** 45-60 seconds (quality is worth it!)

**Why the wait?**
- 5+ LLM API calls (one per agent)
- Graph algorithms for dependency validation
- Iterative refinement if quality < 75%
- Each agent reasons deeply, not just generates

---

## 🎯 Why This Matters

### Traditional AI App
```
❌ Single API call
❌ No validation
❌ No refinement
❌ Black box output
❌ Hope it's good
```

### This Agent System
```
✅ 5 specialized agents
✅ Automatic validation with algorithms
✅ Iterative refinement until quality ≥ 75%
✅ Transparent reasoning at every stage
✅ Confidence you can trust
```

---

## 📝 License

MIT

---

## 🙏 Built With

This demonstrates true **agent-driven architecture** where:
- Agents have autonomy (make decisions, not just process)
- Agents collaborate (pass context, build on each other's work)
- Intelligence is iterative (validate → refine → improve)
- Reasoning is observable (every decision logged)

Not just "AI-powered" – truly **agent-driven**! 🤖✨
