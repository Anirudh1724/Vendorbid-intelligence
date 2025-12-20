# 🏛️ Vendor Bid Evaluation System

An AI-powered agentic system that automates clause-by-clause vendor bid evaluation against government RFPs with explainable reasoning, counterfactual analysis, and audit-ready reporting.

## 🏗️ Project Structure

```
vendor-bid-evaluator/
├── backend/                 # FastAPI backend
│   ├── main.py              # API endpoints
│   ├── requirements.txt     # Python dependencies
│   ├── .env                 # Environment variables
│   └── app/
│       ├── state.py         # State schema
│       ├── workflow.py      # LangGraph workflow
│       ├── pdf_parser.py    # PDF extraction
│       └── agents/          # 5 AI agents
├── frontend/                # React + Tailwind frontend
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── api/             # API client
│       └── components/      # UI components
└── data/
    └── vendors/             # Sample vendor bids
```

## 🚀 Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- OpenAI API key with GPT-4 access

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
# Edit .env and add your OpenAI API key:
# OPENAI_API_KEY=sk-your-api-key-here

# Start backend server
uvicorn main:app --reload --port 8000
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Open http://localhost:5173 in your browser.

## 🤖 Agentic Architecture

The system uses **5 specialized AI agents** orchestrated by LangGraph:

| Agent | Role | Agentic Capabilities |
|-------|------|---------------------|
| **Orchestrator** | Dynamic workflow control | LLM-based routing, replanning |
| **RFP Intelligence** | Clause extraction | Self-critique, ambiguity detection |
| **Vendor Intelligence** | Bid parsing | Multi-strategy retry, evidence tagging |
| **Compliance & Reasoning** | Evaluation engine | Counterfactuals, self-critique loop |
| **Report Generator** | Audit reports | Intelligent summarization |

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/evaluate` | Upload RFP + vendor bids, start evaluation |
| GET | `/api/status/{job_id}` | Check evaluation status |
| GET | `/api/results/{job_id}` | Get evaluation results |
| GET | `/api/report/{job_id}` | Download report (markdown/PDF) |
| GET | `/api/health` | Health check |

## 📖 Usage

1. **Upload RFP** - Drag & drop your Request for Proposal (PDF or TXT)
2. **Upload Vendor Bids** - Drag & drop one or more vendor bid documents
3. **Run Evaluation** - Click "Run Evaluation" to start the agentic workflow
4. **Review Results** - See compliance matrix, risk flags, and detailed assessments
5. **Download Report** - Export the audit-ready report as Markdown or PDF

## 🔧 Technical Stack

### Backend
- **Agent Orchestration**: LangGraph
- **LLM Framework**: LangChain
- **LLM Model**: GPT-4o (configurable)
- **Web Framework**: FastAPI
- **PDF Processing**: PyMuPDF + pdfplumber

### Frontend
- **Framework**: React 18
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **State**: React Hooks

## ☁️ GCP Deployment

### Backend (Cloud Run)
```bash
cd backend
gcloud run deploy vendor-evaluator-api --source .
```

### Frontend (Cloud Run / Firebase Hosting)
```bash
cd frontend
npm run build
# Deploy dist/ to hosting
```

## ⚠️ Disclaimer

This is a decision-support tool. Final vendor selection must be made by authorized human officers.

## 📄 License

MIT License
