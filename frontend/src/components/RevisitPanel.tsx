import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Upload,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Trash2,
  Microscope,
  Zap,
  ClipboardList,
  ArrowRight,
  User,
  Calendar,
  Activity,
  Stethoscope,
  Pill,
  BookOpen,
  Heart,
  Shield,
  TrendingUp,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useAppStore } from "@/store/useAppStore";
import { useToast } from "@/hooks/use-toast";
import { uploadReport, readReportText, runFinalDiagnosis } from "@/services/api";

const RevisitPanel = () => {
  const {
    visitRecords,
    selectedVisitId,
    setSelectedVisitId,
    labReport,
    setLabReport,
    finalDiagnosis,
    setFinalDiagnosis,
    revisitInProgress,
    setRevisitInProgress,
  } = useAppStore();
  const { toast } = useToast();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reportText, setReportText] = useState("");
  const [uploadMode, setUploadMode] = useState<"file" | "text">("file");
  const [processingReport, setProcessingReport] = useState(false);
  const [progress, setProgress] = useState(0);

  const selectedVisit = visitRecords.find((v) => v.id === selectedVisitId);

  /* ── Derive active step ── */
  const activeStep = !selectedVisit ? 1 : !labReport || labReport.lab_values.length === 0 ? 2 : 3;

  // ── Handle PDF upload ──
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      toast({ title: "Invalid File", description: "Please upload a PDF file.", variant: "destructive" });
      return;
    }

    setProcessingReport(true);
    try {
      const result = await uploadReport(file);
      const labValues = result.lab_values || [];
      const summary = result.summary || "";
      if (labValues.length === 0 && summary.toLowerCase().includes("fail")) {
        toast({ title: "Report Error", description: summary, variant: "destructive" });
      } else if (labValues.length === 0) {
        toast({ title: "No Values Found", description: "Could not extract lab values from this report. Try pasting the text instead.", variant: "destructive" });
      } else {
        setLabReport({ lab_values: labValues, summary });
        toast({ title: "Report Processed", description: `Extracted ${labValues.length} lab values.` });
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || "Could not process report.";
      toast({ title: "Upload Failed", description: msg, variant: "destructive" });
    } finally {
      setProcessingReport(false);
    }
  };

  // ── Handle raw text submit ──
  const handleTextSubmit = async () => {
    if (!reportText.trim()) {
      toast({ title: "Empty Input", description: "Paste lab report text first.", variant: "destructive" });
      return;
    }
    setProcessingReport(true);
    try {
      const result = await readReportText(reportText.trim());
      const labValues = result.lab_values || [];
      const summary = result.summary || "";
      if (labValues.length === 0 && summary.toLowerCase().includes("fail")) {
        toast({ title: "Report Error", description: summary, variant: "destructive" });
      } else if (labValues.length === 0) {
        toast({ title: "No Values Found", description: "Could not extract lab values from this text. Check the format and try again.", variant: "destructive" });
      } else {
        setLabReport({ lab_values: labValues, summary });
        toast({ title: "Report Processed", description: `Extracted ${labValues.length} lab values.` });
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || "Could not parse report.";
      toast({ title: "Processing Failed", description: msg, variant: "destructive" });
    } finally {
      setProcessingReport(false);
    }
  };

  // ── Run final diagnosis ──
  const handleFinalDiagnosis = async () => {
    if (!selectedVisit) {
      toast({ title: "No Visit Selected", description: "Select a previous visit first.", variant: "destructive" });
      return;
    }
    if (!labReport || labReport.lab_values.length === 0) {
      toast({ title: "No Lab Report", description: "Upload or paste a lab report first.", variant: "destructive" });
      return;
    }

    setRevisitInProgress(true);
    setFinalDiagnosis(null);
    setProgress(10);

    const progressTimer = setInterval(() => {
      setProgress((p) => Math.min(p + 8, 90));
    }, 800);

    try {
      const pc = selectedVisit.patientCase;
      const result = await runFinalDiagnosis({
        symptoms: pc.symptoms,
        age: pc.age,
        gender: pc.gender,
        medicalHistory: pc.medicalHistory,
        currentMedications: Array.isArray(pc.currentMedications)
          ? pc.currentMedications.join(", ")
          : pc.currentMedications,
        urgency: pc.urgency,
        first_visit_analysis: selectedVisit.analysisResult,
        lab_report: labReport,
      });

      clearInterval(progressTimer);
      setProgress(100);
      setFinalDiagnosis(result.final_diagnosis || result);
      toast({ title: "Final Diagnosis Ready", description: "Comprehensive diagnosis has been generated." });
    } catch (err: any) {
      clearInterval(progressTimer);
      setProgress(0);
      toast({
        title: "Diagnosis Failed",
        description: err?.response?.data?.error || err?.message || "Could not generate final diagnosis.",
        variant: "destructive",
      });
    } finally {
      setRevisitInProgress(false);
    }
  };

  /* ── Empty state ── */
  if (visitRecords.length === 0) {
    return (
      <Card className="shadow-card">
        <CardContent className="py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-muted/60 flex items-center justify-center mx-auto mb-4">
            <ClipboardList className="h-8 w-8 text-muted-foreground/60" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No Previous Visits</h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            Complete a first visit analysis to get started. Switch to the <strong>New Visit</strong> tab,
            enter patient symptoms, and run the AI analysis. You can then return here to upload lab reports.
          </p>
        </CardContent>
      </Card>
    );
  }

  /* ── Stepper indicator ── */
  const steps = [
    { num: 1, label: "Select Visit" },
    { num: 2, label: "Upload Report" },
    { num: 3, label: "Final Diagnosis" },
  ];

  return (
    <div className="space-y-6">
      {/* ── Horizontal Stepper ── */}
      <div className="flex items-center justify-center gap-0">
        {steps.map((step, idx) => {
          const isCompleted = activeStep > step.num;
          const isCurrent = activeStep === step.num;
          return (
            <div key={step.num} className="flex items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                    isCompleted
                      ? "bg-green-500 text-white"
                      : isCurrent
                      ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isCompleted ? <CheckCircle className="h-4 w-4" /> : step.num}
                </div>
                <span className={`text-xs mt-1.5 font-medium ${isCurrent ? "text-primary" : "text-muted-foreground"}`}>
                  {step.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div className={`w-16 sm:w-24 h-0.5 mx-2 mb-5 transition-colors ${isCompleted ? "bg-green-500" : "bg-muted"}`} />
              )}
            </div>
          );
        })}
      </div>

      {/* ── Two-column body ── */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* ── LEFT: Visit selection + summary ── */}
        <div className="space-y-4">
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-primary" />
                Previous Visits
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {visitRecords.map((visit) => {
                const isSelected = selectedVisitId === visit.id;
                return (
                  <div
                    key={visit.id}
                    className={`p-3 rounded-lg border cursor-pointer transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "hover:border-muted-foreground/30 hover:bg-accent/20"
                    }`}
                    onClick={() => {
                      setSelectedVisitId(visit.id);
                      setLabReport(null);
                      setFinalDiagnosis(null);
                    }}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm font-medium">{visit.patientCase.patientId}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          {new Date(visit.createdAt).toLocaleDateString()}
                        </span>
                        {isSelected && <CheckCircle className="h-3.5 w-3.5 text-primary ml-1" />}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {visit.patientCase.symptoms}
                    </p>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Visit detail card */}
          {selectedVisit && (
            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-primary" />
                  First Visit Summary
                  <Badge variant="outline" className="ml-auto text-[10px] font-normal">
                    {new Date(selectedVisit.createdAt).toLocaleDateString()}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
                {/* ── Patient Info Row ── */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 text-center">
                    <User className="h-3.5 w-3.5 mx-auto mb-1 text-blue-600" />
                    <p className="text-xs text-muted-foreground">Age</p>
                    <p className="text-sm font-bold text-blue-700 dark:text-blue-400">{selectedVisit.patientCase.age}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-purple-50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900 text-center">
                    <Heart className="h-3.5 w-3.5 mx-auto mb-1 text-purple-600" />
                    <p className="text-xs text-muted-foreground">Gender</p>
                    <p className="text-sm font-bold text-purple-700 dark:text-purple-400 capitalize">{selectedVisit.patientCase.gender}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900 text-center">
                    <Shield className="h-3.5 w-3.5 mx-auto mb-1 text-amber-600" />
                    <p className="text-xs text-muted-foreground">Urgency</p>
                    <p className={`text-sm font-bold capitalize ${
                      selectedVisit.patientCase.urgency === 'critical' ? 'text-red-600' :
                      selectedVisit.patientCase.urgency === 'high' ? 'text-orange-600' :
                      selectedVisit.patientCase.urgency === 'medium' ? 'text-amber-600' : 'text-green-600'
                    }`}>{selectedVisit.patientCase.urgency}</p>
                  </div>
                </div>

                {/* ── Presenting Symptoms ── */}
                <div className="p-3 rounded-lg border bg-muted/20">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Activity className="h-3.5 w-3.5 text-red-500" />
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Presenting Symptoms</span>
                  </div>
                  <p className="text-sm leading-relaxed">{selectedVisit.patientCase.symptoms}</p>
                </div>

                {/* ── Medical History & Medications ── */}
                {(selectedVisit.patientCase.medicalHistory || (selectedVisit.patientCase.currentMedications && (Array.isArray(selectedVisit.patientCase.currentMedications) ? selectedVisit.patientCase.currentMedications.length > 0 : selectedVisit.patientCase.currentMedications))) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedVisit.patientCase.medicalHistory && (
                      <div className="p-2.5 rounded-lg border bg-card">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Medical History</p>
                        <p className="text-xs leading-relaxed">{selectedVisit.patientCase.medicalHistory}</p>
                      </div>
                    )}
                    {selectedVisit.patientCase.currentMedications && (
                      <div className="p-2.5 rounded-lg border bg-card">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Current Medications</p>
                        <p className="text-xs leading-relaxed">
                          {Array.isArray(selectedVisit.patientCase.currentMedications)
                            ? selectedVisit.patientCase.currentMedications.join(", ")
                            : selectedVisit.patientCase.currentMedications}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <Separator />

                {/* ── Top Differentials from First Visit ── */}
                {selectedVisit.analysisResult?.symptom_analysis?.top_differentials?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <TrendingUp className="h-3.5 w-3.5 text-primary" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Top Differentials</span>
                    </div>
                    <div className="space-y-2">
                      {selectedVisit.analysisResult.symptom_analysis.top_differentials.slice(0, 5).map((diff: any, i: number) => (
                        <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-lg border bg-card hover:bg-accent/20 transition-colors">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                            i === 0 ? 'bg-primary text-primary-foreground' :
                            i === 1 ? 'bg-primary/60 text-primary-foreground' : 'bg-muted text-muted-foreground'
                          }`}>
                            {i + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium">{diff.name || diff.condition}</span>
                              {diff.icd10cm_code && (
                                <Badge variant="outline" className="font-mono text-[10px] shrink-0">{diff.icd10cm_code}</Badge>
                              )}
                              {diff.likelihood && (
                                <Badge className={`text-[10px] shrink-0 ${
                                  diff.likelihood === 'High' || diff.likelihood === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                                  diff.likelihood === 'Medium' || diff.likelihood === 'medium' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                  'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                }`}>{diff.likelihood}</Badge>
                              )}
                            </div>
                            {diff.rationale && (
                              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{diff.rationale}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Treatment Recommendations from First Visit ── */}
                {selectedVisit.analysisResult?.treatment?.treatments?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <Pill className="h-3.5 w-3.5 text-green-600" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Initial Treatment Plan</span>
                    </div>
                    <div className="space-y-1.5">
                      {selectedVisit.analysisResult.treatment.treatments.slice(0, 6).map((tx: any, i: number) => (
                        <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-green-50/50 dark:bg-green-950/20 border border-green-100 dark:border-green-900/40">
                          <Pill className="h-3 w-3 mt-0.5 text-green-600 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-medium">{tx.name}</span>
                              {tx.type && (
                                <Badge variant="secondary" className="text-[10px] capitalize">{tx.type}</Badge>
                              )}
                            </div>
                            {tx.rationale && (
                              <p className="text-[11px] text-muted-foreground mt-0.5">{tx.rationale}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Clinical Summary ── */}
                {selectedVisit.analysisResult?.summary?.clinical_summary && (
                  <div className="p-3 rounded-lg bg-gradient-to-r from-blue-50/80 to-indigo-50/80 dark:from-blue-950/20 dark:to-indigo-950/20 border border-blue-100 dark:border-blue-900/40">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">Clinical Summary</span>
                    </div>
                    <p className="text-xs leading-relaxed text-foreground/80">
                      {selectedVisit.analysisResult.summary.clinical_summary}
                    </p>
                  </div>
                )}

                {/* ── Suggested Tests ── */}
                {selectedVisit.suggestedTests.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <Microscope className="h-3.5 w-3.5 text-orange-500" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recommended Tests</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedVisit.suggestedTests.map((t, i) => (
                        <Badge key={i} variant="secondary" className="text-xs px-2.5 py-1 bg-orange-50 text-orange-700 dark:bg-orange-950/30 dark:text-orange-400 border border-orange-200 dark:border-orange-900/40">
                          <Microscope className="h-2.5 w-2.5 mr-1" />
                          {t.length > 40 ? t.slice(0, 40) + "…" : t}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* ── RIGHT: Upload + Generate ── */}
        <div className="space-y-4">
          {!selectedVisit ? (
            /* Placeholder when no visit selected */
            <Card className="shadow-card h-full">
              <CardContent className="flex flex-col items-center justify-center h-full py-16 text-center">
                <ArrowRight className="h-8 w-8 text-muted-foreground/40 mb-3 -rotate-180 lg:rotate-0" />
                <p className="text-sm text-muted-foreground">Select a previous visit to continue</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Upload card */}
              <Card className="shadow-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Upload className="h-4 w-4 text-primary" />
                    Lab Report
                    {labReport && labReport.lab_values.length > 0 && (
                      <Badge className="bg-green-100 text-green-700 text-[10px] ml-auto">
                        <CheckCircle className="h-3 w-3 mr-1" /> Ready
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Upload mode toggle */}
                  <div className="flex gap-2">
                    <Button
                      variant={uploadMode === "file" ? "default" : "outline"}
                      size="sm"
                      className="flex-1"
                      onClick={() => setUploadMode("file")}
                    >
                      <Upload className="h-3.5 w-3.5 mr-1.5" /> Upload PDF
                    </Button>
                    <Button
                      variant={uploadMode === "text" ? "default" : "outline"}
                      size="sm"
                      className="flex-1"
                      onClick={() => setUploadMode("text")}
                    >
                      <FileText className="h-3.5 w-3.5 mr-1.5" /> Paste Text
                    </Button>
                  </div>

                  {uploadMode === "file" ? (
                    <div
                      className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:bg-accent/30 hover:border-primary/40 transition-all"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                      <Upload className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm font-medium">Drop or click to upload</p>
                      <p className="text-xs text-muted-foreground mt-0.5">PDF lab reports only</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Textarea
                        placeholder={"Paste lab report text here...\n\nExample:\nHemoglobin: 11.2 g/dL (Normal: 12.0-16.0)\nWBC: 12,500 /uL (Normal: 4,500-11,000)"}
                        value={reportText}
                        onChange={(e) => setReportText(e.target.value)}
                        rows={5}
                        className="font-mono text-xs"
                      />
                      <Button onClick={handleTextSubmit} disabled={processingReport || !reportText.trim()} size="sm" className="w-full">
                        <Microscope className="h-3.5 w-3.5 mr-1.5" />
                        {processingReport ? "Processing..." : "Process Report"}
                      </Button>
                    </div>
                  )}

                  {processingReport && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground py-1">
                      <Clock className="h-4 w-4 animate-spin" />
                      Analyzing lab report with AI...
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Lab results table */}
              {labReport && labReport.lab_values.length > 0 && (
                <Card className="shadow-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Microscope className="h-4 w-4 text-green-600" />
                        Extracted Values ({labReport.lab_values.length})
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-muted-foreground"
                        onClick={() => { setLabReport(null); setReportText(""); }}
                      >
                        <Trash2 className="h-3 w-3 mr-1" /> Clear
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="rounded-lg border overflow-hidden max-h-[240px] overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/60 sticky top-0">
                          <tr>
                            <th className="text-left p-2 font-semibold">Test</th>
                            <th className="text-left p-2 font-semibold">Value</th>
                            <th className="text-left p-2 font-semibold">Reference</th>
                            <th className="text-center p-2 font-semibold">Flag</th>
                          </tr>
                        </thead>
                        <tbody>
                          {labReport.lab_values.map((lv: any, i: number) => (
                            <tr key={i} className="border-t hover:bg-muted/20">
                              <td className="p-2 font-medium">{lv.test_name}</td>
                              <td className="p-2 font-mono">{lv.value} {lv.unit}</td>
                              <td className="p-2 text-muted-foreground">{lv.reference_range}</td>
                              <td className="p-2 text-center">
                                {lv.flag === "high" && <Badge className="bg-red-100 text-red-700 text-[10px] px-1.5">HIGH</Badge>}
                                {lv.flag === "low" && <Badge className="bg-blue-100 text-blue-700 text-[10px] px-1.5">LOW</Badge>}
                                {lv.flag === "normal" && <Badge className="bg-green-100 text-green-700 text-[10px] px-1.5">OK</Badge>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {labReport.summary && (
                      <div className="mt-3 p-2.5 bg-muted/30 rounded-lg text-xs text-muted-foreground leading-relaxed">
                        <span className="font-semibold text-foreground">AI Summary: </span>
                        {labReport.summary}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Generate Diagnosis button */}
              {labReport && labReport.lab_values.length > 0 && (
                <Card className="shadow-card border-t-4 border-t-primary">
                  <CardContent className="pt-5 pb-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm">
                      <Zap className="h-4 w-4 text-primary" />
                      <span className="font-semibold">Ready to Generate Final Diagnosis</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Combines first-visit symptom analysis with lab results for a comprehensive diagnosis.
                    </p>

                    {revisitInProgress && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Analyzing...</span>
                          <span className="font-medium">{Math.round(progress)}%</span>
                        </div>
                        <Progress value={progress} className="h-1.5" />
                      </div>
                    )}

                    <Button
                      onClick={handleFinalDiagnosis}
                      disabled={revisitInProgress}
                      className="w-full"
                      size="lg"
                    >
                      <Zap className="h-4 w-4 mr-2" />
                      {revisitInProgress ? "Generating..." : "Generate Final Diagnosis"}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default RevisitPanel;
