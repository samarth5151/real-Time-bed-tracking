import json
from typing import Annotated
from langgraph.graph import StateGraph, START, END

from backend.agents.symptom_analyzer import symptom_analyzer_agent
from backend.agents.literature_agent import literature_agent
from backend.agents.case_matcher import case_matcher_agent
from backend.agents.treatment_agent import treatment_agent
from backend.agents.summarizer_agent import summarizer_agent
from backend.agents.conversation_extractor import conversation_extractor_agent
from backend.agents.report_reader import report_reader_agent
from backend.agents.final_diagnosis_agent import final_diagnosis_agent

def merge_state(existing: dict, new: dict) -> dict:
    res = existing.copy() if existing else {}
    if new:
        res.update(new)
    return res

State = Annotated[dict, merge_state]

# -------------------------------
# Orchestrator Graph
# -------------------------------
def build_orchestrator_graph():
    graph = StateGraph(State)

    # Add agents as nodes (7 agents total)
    graph.add_node("conversation_extractor", conversation_extractor_agent)
    graph.add_node("report_reader", report_reader_agent)
    graph.add_node("symptom_analyzer", symptom_analyzer_agent)
    graph.add_node("literature_agent", literature_agent)
    graph.add_node("case_matcher", case_matcher_agent)
    graph.add_node("treatment_agent", treatment_agent)
    graph.add_node("summarizer_agent", summarizer_agent)
    graph.add_node("final_diagnosis_agent", final_diagnosis_agent)

    # Flow (Parallelized):
    # Phase 1: Extractor & Reader run in parallel
    graph.add_edge(START, "conversation_extractor")
    graph.add_edge(START, "report_reader")
    
    # Sync 1: Symptom Analyzer
    graph.add_edge("conversation_extractor", "symptom_analyzer")
    graph.add_edge("report_reader", "symptom_analyzer")
    
    # Phase 2: Literature, Case Matcher, and Treatment run in parallel
    graph.add_edge("symptom_analyzer", "literature_agent")
    graph.add_edge("symptom_analyzer", "case_matcher")
    graph.add_edge("symptom_analyzer", "treatment_agent")

    # Sync 2: Summarizer Agent
    graph.add_edge("literature_agent", "summarizer_agent")
    graph.add_edge("case_matcher", "summarizer_agent")
    graph.add_edge("treatment_agent", "summarizer_agent")

    # Final Phase
    graph.add_edge("summarizer_agent", "final_diagnosis_agent")
    graph.add_edge("final_diagnosis_agent", END)

    return graph.compile()
