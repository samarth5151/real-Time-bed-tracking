import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
    Play,
    Square,
    RotateCcw,
    Clock,
    CheckCircle,
    AlertCircle,
    Workflow,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { analyzePatientCase } from "@/services/api";
import { useToast } from "@/hooks/use-toast";

const WORKFLOW_STEPS = [
    { id: "conversation", name: "Conversation Extractor", description: "Extracting clinical data from transcript" },
    { id: "report", name: "Report Reader", description: "Reading & parsing lab report values" },
    { id: "symptom", name: "Symptom Analyzer", description: "Identifying differential diagnoses" },
    { id: "literature", name: "Literature Agent", description: "Searching PubMed for evidence" },
    { id: "case", name: "Case Matcher", description: "Matching ICD/SNOMED ontologies" },
    { id: "treatment", name: "Treatment Agent", description: "Generating treatment options via RxNorm" },
    { id: "final_diagnosis", name: "Final Diagnosis Agent", description: "Synthesizing consolidated AI diagnosis" },
];

const WorkflowPanel = () => {
    const {
        currentCase,
        analysisInProgress,
        agentResults,
        setAnalysisInProgress,
        updateAgentResult,
        clearResults,
        updateStats,
        incrementCompletedCases,
        incrementCasesAnalyzed,
        stats,
    } = useAppStore();
    const { toast } = useToast();

    /* ── helpers ── */
    const getStatus = (stepId: string) =>
        agentResults.find((r) => r.agentName === stepId)?.status || "pending";

    const progress =
        (agentResults.filter((r) => r.status === "completed").length /
            WORKFLOW_STEPS.length) *
        100;

    const StatusIcon = ({ status }: { status: string }) => {
        if (status === "completed") return <CheckCircle className="h-4 w-4 text-green-600" />;
        if (status === "running") return <Clock className="h-4 w-4 text-blue-500 animate-spin" />;
        if (status === "error") return <AlertCircle className="h-4 w-4 text-red-500" />;
        return <Clock className="h-4 w-4 text-gray-300" />;
    };

    const badgeColor = (status: string) => {
        if (status === "completed") return "bg-green-500 text-white";
        if (status === "running") return "bg-blue-500 text-white";
        if (status === "error") return "bg-red-500 text-white";
        return "bg-gray-100 text-gray-500";
    };

    /* ── mark all steps running sequentially ── */
    const activateSteps = async () => {
        for (let i = 0; i < WORKFLOW_STEPS.length; i++) {
            await new Promise<void>((r) => setTimeout(r, i * 250));
            updateAgentResult(WORKFLOW_STEPS[i].id, "running");
        }
    };

    /* ── main analysis handler ── */
    const handleStart = async () => {
        if (!currentCase) {
            toast({
                title: "No Patient Case",
                description: "Please fill in patient details in the form first.",
                variant: "destructive",
            });
            return;
        }

        setAnalysisInProgress(true);
        clearResults();
        updateStats({ progress: 0 });
        const startMs = Date.now();

        // Light animation — mark all steps "running" in sequence
        activateSteps();

        // Interval to animate progress bar while awaiting API
        const tickInterval = setInterval(() => {
            const cur = useAppStore.getState().stats.progress;
            if (cur < 88) updateStats({ progress: cur + 1.5 });
        }, 1200);

        try {
            const payload = {
                ...currentCase,
                currentMedications: Array.isArray(currentCase.currentMedications)
                    ? currentCase.currentMedications.join(", ")
                    : currentCase.currentMedications,
            } as any;

            const response = await analyzePatientCase(payload);

            clearInterval(tickInterval);

            // Map backend response keys → step ids
            const resultMap: Record<string, any> = {
                conversation: response?.extracted_info || response?.conversation_analysis || null,
                report: response?.report_extracted || response?.report_analysis || null,
                symptom: response?.symptom_analysis || null,
                literature: response?.literature || null,
                case: response?.case_matcher || null,
                treatment: response?.treatment || null,
                final_diagnosis: response?.final_diagnosis || null,
            };

            // Reveal completed steps one by one
            for (let i = 0; i < WORKFLOW_STEPS.length; i++) {
                await new Promise<void>((r) => setTimeout(r, 350));
                updateAgentResult(WORKFLOW_STEPS[i].id, "completed", resultMap[WORKFLOW_STEPS[i].id]);
                updateStats({ progress: ((i + 1) / WORKFLOW_STEPS.length) * 100 });
            }

            const elapsed = Math.floor((Date.now() - startMs) / 1000);
            incrementCompletedCases();
            incrementCasesAnalyzed();
            updateStats({ totalAnalysisTime: stats.totalAnalysisTime + elapsed });

            toast({ title: "✅ Analysis Complete", description: "All 7 agents finished successfully." });
        } catch (err: any) {
            clearInterval(tickInterval);
            // Mark any still-running/pending steps as error
            WORKFLOW_STEPS.forEach((s) => {
                const st = useAppStore.getState().agentResults.find((r) => r.agentName === s.id);
                if (!st || st.status !== "completed") {
                    updateAgentResult(s.id, "error", { message: err?.message || "Request failed" });
                }
            });
            incrementCasesAnalyzed();
            updateStats({ progress: 0 });
            toast({
                title: "❌ Analysis Failed",
                description: err?.message || "Backend returned an error. Is the server running?",
                variant: "destructive",
            });
        } finally {
            setAnalysisInProgress(false);
        }
    };

    const handleStop = () => {
        setAnalysisInProgress(false);
        toast({ title: "Stopped", description: "Analysis was manually stopped." });
    };

    const handleReset = () => {
        clearResults();
        setAnalysisInProgress(false);
        updateStats({ progress: 0 });
        toast({ title: "Reset", description: "Workflow cleared and ready." });
    };

    return (
        <Card className="shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-2">
                        <Workflow className="h-5 w-5 text-blue-600" />
                        <span style={{ fontSize: 15 }}>7-Agent Diagnostic Workflow</span>
                    </div>
                    <div className="flex gap-2">
                        {!analysisInProgress ? (
                            <Button
                                onClick={handleStart}
                                disabled={!currentCase}
                                style={{ background: "#2563eb", color: "#fff", fontSize: 13 }}
                            >
                                <Play className="w-4 h-4 mr-1.5" /> Run Analysis
                            </Button>
                        ) : (
                            <Button onClick={handleStop} variant="destructive" style={{ fontSize: 13 }}>
                                <Square className="w-4 h-4 mr-1.5" /> Stop
                            </Button>
                        )}
                        <Button onClick={handleReset} variant="outline" style={{ fontSize: 13 }}>
                            <RotateCcw className="w-4 h-4 mr-1.5" /> Reset
                        </Button>
                    </div>
                </CardTitle>
            </CardHeader>

            <CardContent className="space-y-5">
                {/* Progress bar */}
                <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-gray-500">
                        <span>Overall Progress</span>
                        <span className="font-semibold text-gray-700">{Math.round(progress)}%</span>
                    </div>
                    <Progress value={progress} className="h-2" />
                </div>

                {/* Step list */}
                <div className="space-y-2">
                    {WORKFLOW_STEPS.map((step, idx) => {
                        const status = getStatus(step.id);
                        return (
                            <div
                                key={step.id}
                                className="flex items-center gap-3 p-3 rounded-lg border transition-all"
                                style={{
                                    background: status === "completed" ? "#f0fdf4"
                                        : status === "running" ? "#eff6ff"
                                            : status === "error" ? "#fef2f2"
                                                : "#fff",
                                    borderColor: status === "completed" ? "#bbf7d0"
                                        : status === "running" ? "#bfdbfe"
                                            : status === "error" ? "#fecaca"
                                                : "#e5e7eb",
                                }}
                            >
                                {/* Step number */}
                                <div
                                    className="flex items-center justify-center shrink-0 rounded-full text-xs font-bold"
                                    style={{
                                        width: 28, height: 28,
                                        background: status === "completed" ? "#16a34a"
                                            : status === "running" ? "#2563eb"
                                                : status === "error" ? "#dc2626"
                                                    : "#e5e7eb",
                                        color: status === "pending" ? "#6b7280" : "#fff",
                                    }}
                                >
                                    {idx + 1}
                                </div>

                                {/* Name + description */}
                                <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-sm text-gray-900 truncate">{step.name}</p>
                                    <p className="text-xs text-gray-500 truncate">{step.description}</p>
                                </div>

                                {/* Status badge */}
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <StatusIcon status={status} />
                                    <Badge className={`${badgeColor(status)} text-xs py-0.5`} variant="secondary">
                                        {status}
                                    </Badge>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* No case hint */}
                {!currentCase && (
                    <p className="text-center text-xs text-gray-400 pt-1">
                        ℹ️ Fill in patient details in the form on the left to enable analysis.
                    </p>
                )}
            </CardContent>
        </Card>
    );
};

export default WorkflowPanel;
