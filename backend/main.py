"""
FastAPI Backend for Vendor Bid Evaluation System

Incremental Agentic API with SSE Streaming:
- Separate RFP and vendor upload endpoints
- Real-time SSE streaming for agent progress
- Immediate processing on upload
- Tiered scoring with disqualification
"""

import os
import uuid
import asyncio
from datetime import datetime
from typing import Optional, AsyncGenerator
from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = FastAPI(
    title="Vendor Bid Evaluator API",
    description="AI-powered clause-by-clause vendor compliance evaluation with streaming",
    version="2.0.0"
)

# CORS middleware for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage for RFP sessions and evaluation jobs
rfp_sessions: dict = {}  # rfp_id -> session data
evaluation_jobs: dict = {}  # For backward compatibility


# ============================================================================
# PYDANTIC MODELS
# ============================================================================

class EvaluationStatus(BaseModel):
    job_id: str
    status: str
    progress: Optional[int] = 0
    message: Optional[str] = None
    created_at: str
    completed_at: Optional[str] = None


class EvaluationResult(BaseModel):
    job_id: str
    clauses: list
    vendor_profiles: dict
    evaluations: list
    risk_flags: list
    vendor_scores: dict
    report_markdown: Optional[str] = None


# ============================================================================
# HEALTH ENDPOINTS
# ============================================================================

@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": "Vendor Bid Evaluator API",
        "version": "2.0.0",
        "features": ["sse_streaming", "incremental_processing", "tiered_scoring"]
    }


@app.get("/api/health")
async def health_check():
    """API health check."""
    api_key = os.getenv("OPENAI_API_KEY", "")
    return {
        "status": "healthy",
        "openai_configured": bool(api_key and api_key != "your_openai_api_key_here"),
        "timestamp": datetime.now().isoformat()
    }


# ============================================================================
# NEW INCREMENTAL ENDPOINTS - RFP UPLOAD WITH IMMEDIATE PROCESSING
# ============================================================================

@app.get("/api/rfps")
async def get_recent_rfps():
    """Get list of active RFP sessions."""
    rfps = []
    for rfp_id, session in rfp_sessions.items():
        rfps.append({
            "rfp_id": rfp_id,
            "name": session.get("rfp_filename", "Untitled RFP"),
            "status": session.get("status", "unknown"),
            "vendor_count": len(session.get("vendors", {})),
            "created_at": session.get("created_at"),
            "clauses_count": len(session.get("clauses", [])),
            "evaluation_count": len(session.get("evaluations", []))
        })
    # Sort by created_at desc
    rfps.sort(key=lambda x: x["created_at"], reverse=True)
    return rfps


@app.post("/api/rfp/upload")
async def upload_rfp(
    background_tasks: BackgroundTasks,
    rfp_file: UploadFile = File(...)
):
    """
    Upload RFP document and immediately start processing.
    
    Returns rfp_id to:
    1. Stream progress via SSE at /api/rfp/{rfp_id}/stream
    2. Upload vendors later at /api/rfp/{rfp_id}/vendors
    """
    from app.pdf_parser import extract_text_from_pdf
    
    rfp_id = str(uuid.uuid4())
    
    try:
        # Extract RFP content
        rfp_bytes = await rfp_file.read()
        if rfp_file.filename.endswith('.pdf'):
            rfp_content = extract_text_from_pdf(rfp_bytes)
        else:
            rfp_content = rfp_bytes.decode('utf-8')
        
        # Initialize session
        rfp_sessions[rfp_id] = {
            "status": "parsing_rfp",
            "rfp_filename": rfp_file.filename,
            "rfp_content": rfp_content,
            "created_at": datetime.now().isoformat(),
            "clauses": [],
            "vendors": {},
            "vendor_profiles": {},
            "evaluations": [],
            "risk_flags": [],
            "vendor_scores": {},
            "events": [],
            "rfp_complete": False,
            "processing_complete": False,
            "report_markdown": None
        }
        
        # Start RFP processing in background
        background_tasks.add_task(process_rfp_task, rfp_id, rfp_content, rfp_file.filename)
        
        return {
            "rfp_id": rfp_id,
            "status": "processing",
            "message": "RFP uploaded. Processing started immediately.",
            "stream_url": f"/api/rfp/{rfp_id}/stream",
            "add_vendors_url": f"/api/rfp/{rfp_id}/vendors"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process RFP: {str(e)}")


async def process_rfp_task(rfp_id: str, rfp_content: str, rfp_filename: str):
    """Background task to process RFP immediately."""
    from app.sse_events import EventEmitter, agent_start, agent_progress, agent_complete, clause_extracted, rfp_complete
    from app.agents.rfp_intelligence import rfp_intelligence_agent_streaming
    from app.state import create_initial_state
    
    session = rfp_sessions[rfp_id]
    
    try:
        # Emit start event
        session["events"].append(agent_start("RFP Intelligence", "Reading document...").to_sse())
        
        # Create initial state for RFP-only processing
        state = create_initial_state(
            rfp_content=rfp_content,
            rfp_filename=rfp_filename,
            vendor_documents={},
            vendor_filenames={},
            rfp_id=rfp_id
        )
        
        # Process RFP with streaming
        def on_clause(clause):
            session["clauses"].append(clause)
            session["events"].append(clause_extracted(clause).to_sse())
        
        def on_progress(message):
            session["events"].append(agent_progress("RFP Intelligence", message).to_sse())
        
        # Run RFP extraction
        result_state = rfp_intelligence_agent_streaming(state, on_clause=on_clause, on_progress=on_progress)
        
        # Update session
        session["clauses"] = result_state.get("clauses", [])
        session["rfp_complete"] = True
        session["status"] = "rfp_complete"
        
        # Calculate summary
        mandatory = sum(1 for c in session["clauses"] if c.get("severity") == "MANDATORY")
        ambiguous = sum(1 for c in session["clauses"] if c.get("ambiguity_flag"))
        
        session["events"].append(
            agent_complete("RFP Intelligence", f"Extracted {len(session['clauses'])} clauses", {
                "total_clauses": len(session["clauses"]),
                "mandatory": mandatory,
                "ambiguous": ambiguous
            }).to_sse()
        )
        
        session["events"].append(rfp_complete(len(session["clauses"]), mandatory, ambiguous).to_sse())
        
    except Exception as e:
        session["status"] = "error"
        session["error"] = str(e)
        from app.sse_events import error_event
        session["events"].append(error_event(f"RFP processing failed: {str(e)}").to_sse())


@app.get("/api/rfp/{rfp_id}/stream")
async def stream_rfp_progress(rfp_id: str):
    """
    SSE endpoint for streaming RFP processing progress.
    
    Events emitted:
    - agent_start: Agent has started
    - agent_progress: Progress update
    - clause_extracted: A clause was extracted
    - rfp_complete: RFP processing finished
    - error: An error occurred
    """
    if rfp_id not in rfp_sessions:
        raise HTTPException(status_code=404, detail="RFP session not found")
    
    async def event_generator() -> AsyncGenerator[str, None]:
        session = rfp_sessions[rfp_id]
        sent_count = 0
        
        while True:
            # Send any new events
            while sent_count < len(session["events"]):
                yield session["events"][sent_count]
                sent_count += 1
            
            # Check if processing is complete
            if session.get("rfp_complete") or session.get("status") == "error":
                # Send done event
                yield f'data: {{"type": "done", "rfp_complete": true}}\n\n'
                break
            
            await asyncio.sleep(0.1)
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )


@app.get("/api/rfp/{rfp_id}/clauses")
async def get_rfp_clauses(rfp_id: str):
    """Get extracted clauses for an RFP session."""
    if rfp_id not in rfp_sessions:
        raise HTTPException(status_code=404, detail="RFP session not found")
    
    session = rfp_sessions[rfp_id]
    return {
        "rfp_id": rfp_id,
        "status": session["status"],
        "rfp_complete": session["rfp_complete"],
        "clauses": session["clauses"],
        "total_clauses": len(session["clauses"])
    }


@app.post("/api/rfp/{rfp_id}/vendors/upload")
async def upload_vendors(
    rfp_id: str,
    background_tasks: BackgroundTasks,
    vendor_files: list[UploadFile] = File(...)
):
    """
    Upload vendor bids to an existing RFP session.
    
    Processing starts immediately for each vendor.
    Stream progress via /api/rfp/{rfp_id}/vendors/stream
    """
    if rfp_id not in rfp_sessions:
        raise HTTPException(status_code=404, detail="RFP session not found")
    
    session = rfp_sessions[rfp_id]
    
    # Allow vendor upload even if RFP is still processing
    # Vendor extraction can run in parallel, but compliance will wait for RFP
    rfp_in_progress = not session.get("rfp_complete")
    
    from app.pdf_parser import extract_text_from_pdf
    
    vendor_ids = []
    
    for i, vf in enumerate(vendor_files):
        vendor_id = f"vendor_{len(session['vendors']) + i + 1}"
        content_bytes = await vf.read()
        
        if vf.filename.endswith('.pdf'):
            content = extract_text_from_pdf(content_bytes)
        else:
            content = content_bytes.decode('utf-8')
        
        session["vendors"][vendor_id] = {
            "filename": vf.filename,
            "content": content,
            "status": "pending"
        }
        vendor_ids.append(vendor_id)
    
    # Start processing vendors in background (will wait for RFP if needed)
    background_tasks.add_task(process_vendors_task, rfp_id, vendor_ids, rfp_in_progress)
    
    return {
        "rfp_id": rfp_id,
        "vendor_ids": vendor_ids,
        "message": f"Uploaded {len(vendor_ids)} vendor(s). Processing started." + (" (RFP still processing - compliance will start after)" if rfp_in_progress else ""),
        "stream_url": f"/api/rfp/{rfp_id}/vendors/stream"
    }


async def process_vendors_task(rfp_id: str, vendor_ids: list[str], wait_for_rfp: bool = False):
    """Process vendors in parallel with streaming updates.
    
    If wait_for_rfp is True, vendor profile extraction runs immediately but
    compliance evaluation waits until RFP processing is complete.
    """
    from app.sse_events import (
        agent_start, agent_progress, agent_complete, 
        vendor_parsing, vendor_complete, compliance_update, score_update, error_event
    )
    from app.agents.vendor_intelligence import vendor_intelligence_agent_streaming
    from app.agents.compliance import compliance_agent_streaming
    from app.scoring import calculate_vendor_scores
    from app.state import AgentState
    
    session = rfp_sessions[rfp_id]
    session["status"] = "processing_vendors"
    
    # If RFP is still processing, wait for it before starting compliance
    if wait_for_rfp:
        session["events"].append(agent_progress("Orchestrator", "RFP still processing - vendor extraction will start, compliance will wait...").to_sse())
        while not session.get("rfp_complete"):
            await asyncio.sleep(0.5)
    
    async def process_single_vendor(vendor_id):
        vendor_data = session["vendors"][vendor_id]
        vendor_data["status"] = "parsing"
        
        try:
            # Vendor parsing
            session["events"].append(
                vendor_parsing(vendor_id, vendor_data["filename"], "Extracting profile...").to_sse()
            )
            
            # Build state for this vendor
            state = AgentState(
                rfp_id=rfp_id,
                rfp_document="",
                rfp_filename="",
                vendor_documents={vendor_id: vendor_data["content"]},
                vendor_filenames={vendor_id: vendor_data["filename"]},
                clauses=session["clauses"],
                vendor_profiles=session.get("vendor_profiles", {}),
                evaluations=session.get("evaluations", []),
                risk_flags=session.get("risk_flags", []),
                vendor_scores={},
                current_step="vendor_processing",
                next_action=None,
                pending_vendors=[vendor_id],
                evaluated_vendors=[],
                retry_counts={},
                max_retries=3,
                messages=[],
                orchestrator_reasoning=None,
                report_markdown=None,
                report_sections={},
                status="PARSING_VENDORS",
                error_message=None,
                human_review_reasons=[]
            )
            
            # Parse vendor
            def on_vendor_progress(msg):
                session["events"].append(agent_progress("Vendor Intelligence", msg).to_sse())
            
            # Run vendor intelligence (CPU-bound but async wrapper)
            state = await asyncio.to_thread(vendor_intelligence_agent_streaming, state, vendor_id, on_progress=on_vendor_progress)
            
            # Update session with vendor profile
            session["vendor_profiles"].update(state.get("vendor_profiles", {}))
            session["risk_flags"].extend(state.get("risk_flags", []))
            
            vendor_data["status"] = "evaluating"
            profile = session["vendor_profiles"].get(vendor_id, {})
            vendor_name = profile.get("company_name", vendor_data["filename"])
            
            session["events"].append(
                vendor_complete(vendor_id, vendor_name, "Profile extracted").to_sse()
            )
            
            # Compliance evaluation
            session["events"].append(
                agent_start("Compliance Agent", f"Evaluating {vendor_name}...").to_sse()
            )
            
            def on_compliance(clause_id, status, confidence, reasoning):
                session["events"].append(
                    compliance_update(vendor_id, clause_id, status, confidence, reasoning).to_sse()
                )
            
            # Run compliance agent (CPU-bound but async wrapper)
            state = await asyncio.to_thread(compliance_agent_streaming, state, vendor_id, on_evaluation=on_compliance)
            
            # Update evaluations
            session["evaluations"].extend(state.get("evaluations", []))
            session["risk_flags"].extend(state.get("risk_flags", []))
            
            vendor_data["status"] = "complete"
            
            # Calculate scores
            score_state = {
                "clauses": session["clauses"],
                "evaluations": session["evaluations"],
                "risk_flags": session["risk_flags"],
                "vendor_profiles": session["vendor_profiles"]
            }
            scores = calculate_vendor_scores(score_state)
            session["vendor_scores"] = scores
            
            if vendor_id in scores:
                session["events"].append(
                    score_update(vendor_id, scores[vendor_id]).to_sse()
                )
            
            session["events"].append(
                agent_complete("Compliance Agent", f"Evaluation complete for {vendor_name}").to_sse()
            )
            
        except Exception as e:
            vendor_data["status"] = "error"
            vendor_data["error"] = str(e)
            session["events"].append(error_event(f"Vendor {vendor_id} failed: {str(e)}").to_sse())

    # Run all vendors in parallel
    await asyncio.gather(*(process_single_vendor(vid) for vid in vendor_ids))
    
    session["status"] = "vendors_complete"
    session["processing_complete"] = True


@app.get("/api/rfp/{rfp_id}/vendors/stream")
async def stream_vendor_progress(rfp_id: str):
    """
    SSE endpoint for streaming vendor processing + compliance progress.
    
    Events emitted:
    - vendor_parsing: Vendor is being parsed
    - vendor_complete: Vendor profile extracted
    - compliance_update: Clause evaluation result
    - score_update: Vendor score calculated
    """
    if rfp_id not in rfp_sessions:
        raise HTTPException(status_code=404, detail="RFP session not found")
    
    async def event_generator() -> AsyncGenerator[str, None]:
        session = rfp_sessions[rfp_id]
        sent_count = len([e for e in session["events"] if "rfp_complete" in e])  # Skip RFP events
        
        while True:
            # Send any new events
            while sent_count < len(session["events"]):
                yield session["events"][sent_count]
                sent_count += 1
            
            # Check if processing is complete
            if session.get("processing_complete") or session.get("status") == "error":
                yield f'data: {{"type": "done", "processing_complete": true}}\n\n'
                break
            
            await asyncio.sleep(0.1)
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )


@app.get("/api/rfp/{rfp_id}/results")
async def get_session_results(rfp_id: str):
    """Get complete results for an RFP session."""
    if rfp_id not in rfp_sessions:
        raise HTTPException(status_code=404, detail="RFP session not found")
    
    session = rfp_sessions[rfp_id]
    
    return {
        "rfp_id": rfp_id,
        "status": session["status"],
        "rfp_complete": session["rfp_complete"],
        "processing_complete": session.get("processing_complete", False),
        "clauses": session["clauses"],
        "vendor_profiles": session["vendor_profiles"],
        "evaluations": session["evaluations"],
        "risk_flags": session["risk_flags"],
        "vendor_scores": session["vendor_scores"],
        "report_markdown": session.get("report_markdown")
    }


@app.post("/api/rfp/{rfp_id}/report")
async def generate_report(rfp_id: str):
    """Generate final report from existing results (< 5 seconds)."""
    if rfp_id not in rfp_sessions:
        raise HTTPException(status_code=404, detail="RFP session not found")
    
    session = rfp_sessions[rfp_id]
    
    if not session.get("processing_complete"):
        raise HTTPException(status_code=400, detail="Vendor processing not complete")
    
    from app.agents.report_generator import report_generator_agent
    from app.state import AgentState
    
    # Build state for report generation
    state = AgentState(
        rfp_id=rfp_id,
        rfp_document="",
        rfp_filename=session["rfp_filename"],
        vendor_documents={},
        vendor_filenames={v: session["vendors"][v]["filename"] for v in session["vendors"]},
        clauses=session["clauses"],
        vendor_profiles=session["vendor_profiles"],
        evaluations=session["evaluations"],
        risk_flags=session["risk_flags"],
        vendor_scores=session["vendor_scores"],
        current_step="generating_report",
        next_action=None,
        pending_vendors=[],
        evaluated_vendors=list(session["vendor_profiles"].keys()),
        retry_counts={},
        max_retries=3,
        messages=[],
        orchestrator_reasoning=None,
        report_markdown=None,
        report_sections={},
        status="GENERATING_REPORT",
        error_message=None,
        human_review_reasons=[]
    )
    
    # Generate report
    result_state = report_generator_agent(state)
    
    session["report_markdown"] = result_state.get("report_markdown", "")
    
    return {
        "rfp_id": rfp_id,
        "report_markdown": session["report_markdown"],
        "message": "Report generated successfully"
    }


# ============================================================================
# BACKWARD COMPATIBLE ENDPOINTS (Original batch processing)
# ============================================================================

async def run_evaluation_task(job_id: str, rfp_content: str, rfp_filename: str, 
                               vendor_documents: dict, vendor_filenames: dict):
    """Background task to run the evaluation workflow (legacy)."""
    try:
        evaluation_jobs[job_id]["status"] = "running"
        evaluation_jobs[job_id]["message"] = "Starting evaluation workflow..."
        
        from app.workflow import run_evaluation_sync
        
        final_state = run_evaluation_sync(
            rfp_content=rfp_content,
            rfp_filename=rfp_filename,
            vendor_documents=vendor_documents,
            vendor_filenames=vendor_filenames
        )
        
        # Calculate scores
        from app.scoring import calculate_vendor_scores
        scores = calculate_vendor_scores(final_state)
        
        # Store results
        evaluation_jobs[job_id]["status"] = "completed"
        evaluation_jobs[job_id]["completed_at"] = datetime.now().isoformat()
        evaluation_jobs[job_id]["message"] = "Evaluation completed successfully"
        evaluation_jobs[job_id]["results"] = {
            "clauses": final_state.get("clauses", []),
            "vendor_profiles": final_state.get("vendor_profiles", {}),
            "evaluations": final_state.get("evaluations", []),
            "risk_flags": final_state.get("risk_flags", []),
            "vendor_scores": scores,
            "report_markdown": final_state.get("report_markdown", "")
        }
        
    except Exception as e:
        evaluation_jobs[job_id]["status"] = "failed"
        evaluation_jobs[job_id]["message"] = f"Evaluation failed: {str(e)}"
        evaluation_jobs[job_id]["completed_at"] = datetime.now().isoformat()


@app.post("/api/evaluate")
async def start_evaluation(
    background_tasks: BackgroundTasks,
    rfp_file: UploadFile = File(...),
    vendor_files: list[UploadFile] = File(...)
):
    """
    Start a new evaluation job (legacy batch endpoint).
    
    For incremental processing, use /api/rfp/upload instead.
    """
    from app.pdf_parser import extract_text_from_pdf
    
    job_id = str(uuid.uuid4())
    
    try:
        # Extract RFP content
        rfp_bytes = await rfp_file.read()
        if rfp_file.filename.endswith('.pdf'):
            rfp_content = extract_text_from_pdf(rfp_bytes)
        else:
            rfp_content = rfp_bytes.decode('utf-8')
        
        # Extract vendor contents
        vendor_documents = {}
        vendor_filenames = {}
        
        for i, vf in enumerate(vendor_files):
            vendor_id = f"vendor_{i+1}"
            content_bytes = await vf.read()
            
            if vf.filename.endswith('.pdf'):
                content = extract_text_from_pdf(content_bytes)
            else:
                content = content_bytes.decode('utf-8')
            
            vendor_documents[vendor_id] = content
            vendor_filenames[vendor_id] = vf.filename
        
        # Initialize job status
        evaluation_jobs[job_id] = {
            "status": "pending",
            "progress": 0,
            "message": "Job created, starting evaluation...",
            "created_at": datetime.now().isoformat(),
            "completed_at": None,
            "results": None,
            "rfp_filename": rfp_file.filename,
            "vendor_count": len(vendor_files)
        }
        
        # Start background evaluation
        background_tasks.add_task(
            run_evaluation_task,
            job_id,
            rfp_content,
            rfp_file.filename,
            vendor_documents,
            vendor_filenames
        )
        
        return {
            "job_id": job_id,
            "status": "pending",
            "message": f"Evaluation started for {len(vendor_files)} vendor(s)"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start evaluation: {str(e)}")


@app.get("/api/status/{job_id}")
async def get_evaluation_status(job_id: str):
    """Get the status of an evaluation job."""
    if job_id not in evaluation_jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = evaluation_jobs[job_id]
    return {
        "job_id": job_id,
        "status": job["status"],
        "progress": job.get("progress", 0),
        "message": job.get("message"),
        "created_at": job["created_at"],
        "completed_at": job.get("completed_at"),
        "rfp_filename": job.get("rfp_filename"),
        "vendor_count": job.get("vendor_count")
    }


@app.get("/api/results/{job_id}")
async def get_evaluation_results(job_id: str):
    """Get the results of a completed evaluation job."""
    if job_id not in evaluation_jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = evaluation_jobs[job_id]
    
    if job["status"] != "completed":
        raise HTTPException(
            status_code=400, 
            detail=f"Job not completed. Current status: {job['status']}"
        )
    
    return {
        "job_id": job_id,
        **job["results"]
    }


@app.get("/api/report/{job_id}")
async def get_evaluation_report(job_id: str, format: str = "markdown"):
    """
    Get the evaluation report.
    
    Query params:
    - format: 'markdown' or 'pdf'
    """
    if job_id not in evaluation_jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = evaluation_jobs[job_id]
    
    if job["status"] != "completed":
        raise HTTPException(
            status_code=400, 
            detail=f"Job not completed. Current status: {job['status']}"
        )
    
    report_markdown = job["results"].get("report_markdown", "")
    
    if format == "markdown":
        return JSONResponse(
            content={"report": report_markdown},
            media_type="application/json"
        )
    elif format == "pdf":
        try:
            from app.agents.report_generator import export_report_to_pdf
            import tempfile
            
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
                pdf_path = export_report_to_pdf(report_markdown, tmp.name)
                return FileResponse(
                    pdf_path,
                    media_type="application/pdf",
                    filename=f"evaluation_report_{job_id[:8]}.pdf"
                )
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="Invalid format. Use 'markdown' or 'pdf'")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
