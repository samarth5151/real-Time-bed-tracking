import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Stethoscope,
  BookOpen,
  Search,
  Pill,
  Clock,
  MessageSquare,
  FlaskConical,
  Brain,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useToast } from "@/hooks/use-toast";
import { generatePdfReport } from "@/services/api";

const ResultsPanel = () => {
  const { agentResults, currentCase } = useAppStore();
  const { toast } = useToast();
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());

  const toggleSection = (sectionId: string) => {
    const newOpenSections = new Set(openSections);
    if (newOpenSections.has(sectionId)) {
      newOpenSections.delete(sectionId);
    } else {
      newOpenSections.add(sectionId);
    }
    setOpenSections(newOpenSections);
  };

  const handleDownloadReport = async () => {
    try {
      const payload: any = {};
      for (const r of agentResults) {
        if (r.status !== "completed") continue;
        switch (r.agentName) {
          case "symptom":
            payload.symptom_analysis = r.result || {};
            break;
          case "literature":
            payload.literature = r.result || {};
            break;
          case "case":
            payload.case_matcher = r.result || {};
            break;
          case "treatment":
            payload.treatment = r.result || {};
            break;
          case "final_diagnosis":
            payload.final_diagnosis = r.result || {};
            break;
          case "summary":
            payload.summary = r.result || {};
            break;
        }
      }

      if (currentCase) {
        payload.patient_info = {
          patientId: currentCase.patientId,
          age: currentCase.age,
          gender: currentCase.gender,
          medicalHistory: currentCase.medicalHistory,
          currentMedications: currentCase.currentMedications,
          urgency: currentCase.urgency,
          primary_complaint: currentCase.symptoms,
        };
      }

      if (Object.keys(payload).length === 0) {
        toast({
          title: "No Results Ready",
          description: "Run an analysis before downloading a report.",
          variant: "destructive",
        });
        return;
      }

      toast({ title: "Generating PDF", description: "Your report will download shortly." });

      const blob = await generatePdfReport(payload);
      const url = window.URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "analysis_report.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      toast({
        title: "Download Failed",
        description: err?.message || "Could not generate PDF.",
        variant: "destructive",
      });
    }
  };

  const getAgentIcon = (agentName: string) => {
    switch (agentName) {
      case "conversation": return MessageSquare;
      case "report": return FlaskConical;
      case "symptom": return Stethoscope;
      case "literature": return BookOpen;
      case "case": return Search;
      case "treatment": return Pill;
      case "final_diagnosis": return Brain;
      default: return FileText;
    }
  };

  const getAgentTitle = (agentName: string) => {
    switch (agentName) {
      case "conversation": return "Conversation Extraction";
      case "report": return "Lab Report Analysis";
      case "symptom": return "Symptom Analysis";
      case "literature": return "Literature Review";
      case "case": return "Case Matching";
      case "treatment": return "Treatment Suggestions";
      case "final_diagnosis": return "Final Diagnosis";
      default: return "Analysis Results";
    }
  };

  const completedResults = agentResults.filter((r) => r.status === "completed");

  if (completedResults.length === 0) {
    return (
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <FileText className="h-5 w-5 text-primary" />
            <span>Analysis Results</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No results available yet. Start an analysis to see results here.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileText className="h-5 w-5 text-primary" />
            <span>Analysis Results</span>
          </div>
          <Button onClick={handleDownloadReport} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Download PDF
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {completedResults.map((result) => {
          const AgentIcon = getAgentIcon(result.agentName);
          const isOpen = openSections.has(result.agentName);
          const real = (result.result || {}) as any;

          return (
            <Collapsible
              key={result.agentName}
              open={isOpen}
              onOpenChange={() => toggleSection(result.agentName)}
            >
              <CollapsibleTrigger className="w-full">
                <div className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
                  <div className="flex items-center space-x-3">
                    <AgentIcon className="h-5 w-5 text-primary" />
                    <h3 className="font-medium text-left">{getAgentTitle(result.agentName)}</h3>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-status-completed text-white">Completed</Badge>
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </CollapsibleTrigger>

              <CollapsibleContent>
                <div className="mt-3 p-4 bg-muted/30 rounded-lg space-y-3">

                  {/* ── Conversation Extractor ── */}
                  {result.agentName === "conversation" && (
                    <>
                      <div>
                        <h4 className="font-medium mb-2">Extracted Clinical Info:</h4>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          {real.symptoms && (
                            <div className="p-2 bg-card rounded border">
                              <span className="font-medium">Symptoms: </span>{real.symptoms}
                            </div>
                          )}
                          {real.age && (
                            <div className="p-2 bg-card rounded border">
                              <span className="font-medium">Age: </span>{real.age}
                            </div>
                          )}
                          {real.gender && (
                            <div className="p-2 bg-card rounded border">
                              <span className="font-medium">Gender: </span>{real.gender}
                            </div>
                          )}
                          {real.urgency && (
                            <div className="p-2 bg-card rounded border">
                              <span className="font-medium">Urgency: </span>{real.urgency}
                            </div>
                          )}
                          {real.medicalHistory && (
                            <div className="p-2 bg-card rounded border col-span-2">
                              <span className="font-medium">Medical History: </span>{real.medicalHistory}
                            </div>
                          )}
                          {real.currentMedications && (
                            <div className="p-2 bg-card rounded border col-span-2">
                              <span className="font-medium">Medications: </span>{real.currentMedications}
                            </div>
                          )}
                        </div>
                        {!real.symptoms && !real.age && (
                          <p className="text-sm text-muted-foreground">No transcript provided — patient data used directly.</p>
                        )}
                      </div>
                    </>
                  )}

                  {/* ── Report Reader ── */}
                  {result.agentName === "report" && (
                    <>
                      <div>
                        <h4 className="font-medium mb-2">Lab Values:</h4>
                        {(real.lab_values || []).length > 0 ? (
                          <div className="space-y-1">
                            {(real.lab_values || []).map((lv: any, i: number) => (
                              <div key={i} className="flex justify-between p-2 bg-card rounded border text-sm">
                                <span className="font-medium">{lv.name}</span>
                                <span>
                                  {lv.value} {lv.unit}
                                  {lv.flag && (
                                    <Badge variant="destructive" className="ml-1 text-xs">{lv.flag}</Badge>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">No lab report uploaded — report reader skipped.</p>
                        )}
                      </div>
                      {real.summary && (
                        <div>
                          <h4 className="font-medium mb-1">Report Summary:</h4>
                          <p className="text-sm text-muted-foreground">{real.summary}</p>
                        </div>
                      )}
                    </>
                  )}

                  {/* ── Symptom Analyzer ── */}
                  {result.agentName === "symptom" && (
                    <>
                      <div>
                        <h4 className="font-medium mb-2">Key Findings:</h4>
                        <ul className="space-y-1 text-sm text-muted-foreground">
                          {(real.top_differentials || []).map((d: any, index: number) => (
                            <li key={index} className="flex items-start space-x-2">
                              <span className="text-primary">•</span>
                              <span>{d.name}: {d.rationale} (ICD: {d.icd10cm_code})</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span className="text-sm font-medium">Risk Level: </span>
                        <Badge variant="outline">{real.risk_level || "N/A"}</Badge>
                      </div>
                    </>
                  )}

                  {/* ── Literature Agent ── */}
                  {result.agentName === "literature" && (
                    <div>
                      <h4 className="font-medium mb-2">Relevant References:</h4>
                      <div className="space-y-2">
                        {(() => {
                          let articles: any[] = [];
                          if (real.articles?.summaries) {
                            articles = real.articles.summaries;
                          } else if (Array.isArray(real.articles)) {
                            articles = real.articles;
                          } else if (real.articles && typeof real.articles === "object") {
                            articles = (Object.values(real.articles) as any[]).flat();
                          }
                          return articles.map((ref: any, index: number) => (
                            <div key={index} className="p-2 bg-card rounded border">
                              <p className="font-medium text-sm">{ref.title || "Reference"}</p>
                              {ref.pmid && <p className="text-xs text-muted-foreground">PMID: {ref.pmid}</p>}
                              {ref.summary && (
                                <p className="text-xs text-muted-foreground mt-1">{ref.summary.slice(0, 150)}...</p>
                              )}
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  )}

                  {/* ── Case Matcher ── */}
                  {result.agentName === "case" && (
                    <div>
                      <h4 className="font-medium mb-2">Similar Cases:</h4>
                      <div className="space-y-2">
                        {(real.matched_cases || []).map((caseItem: any, index: number) => (
                          <div key={index} className="p-2 bg-card rounded border">
                            <div className="flex justify-between items-start">
                              <span className="font-medium text-sm">{caseItem.name || caseItem.caseId}</span>
                              <Badge variant="outline">
                                {Math.round((caseItem.match_score || caseItem.similarity || 0) * 100) / 100}% match
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">{caseItem.description || caseItem.outcome}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── Treatment Agent ── */}
                  {result.agentName === "treatment" && (
                    <>
                      <div>
                        <h4 className="font-medium mb-2">Drug Treatments:</h4>
                        <div className="space-y-2">
                          {(() => {
                            const treatments: any[] = real.treatments || [];
                            const drugTreatments = treatments.filter((t: any) => {
                              const type = (t.type || "").toLowerCase();
                              return type.includes("drug") || type === "drug";
                            });
                            const toShow = drugTreatments.length > 0 ? drugTreatments : treatments.slice(0, 3);
                            return toShow.map((drug: any, index: number) => (
                              <div key={index} className="p-2 bg-card rounded border">
                                <div className="flex justify-between items-center">
                                  <span className="font-medium text-sm">{drug.name || drug.medication}</span>
                                  {drug.source && <Badge variant="outline">{drug.source}</Badge>}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {drug.class || ""} {drug.rationale ? `- ${drug.rationale.slice(0, 100)}` : ""}
                                </p>
                              </div>
                            ));
                          })()}
                        </div>
                      </div>
                    </>
                  )}

                  {/* ── Final Diagnosis Agent ── */}
                  {result.agentName === "final_diagnosis" && (
                    <>
                      <div>
                        <h4 className="font-medium mb-2">Primary Diagnosis:</h4>
                        <div className="p-3 bg-card rounded border">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm">{real.primary_diagnosis || "Not determined"}</span>
                            {real.confidence && (
                              <Badge className="bg-blue-500 text-white">{real.confidence}% confidence</Badge>
                            )}
                          </div>
                          {real.risk_level && (
                            <Badge variant="outline" className="mt-2">{real.risk_level} Risk</Badge>
                          )}
                        </div>
                      </div>

                      {(real.possible_conditions || []).length > 0 && (
                        <div>
                          <h4 className="font-medium mb-2">Differential Diagnoses:</h4>
                          <div className="space-y-1.5">
                            {(real.possible_conditions || []).map((cond: any, i: number) => (
                              <div key={i} className="p-2 bg-card rounded border">
                                <div className="flex justify-between text-sm mb-1">
                                  <span className="font-medium">{cond.name}</span>
                                  <span className="text-muted-foreground">{cond.confidence}%</span>
                                </div>
                                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-blue-500 rounded-full"
                                    style={{ width: `${cond.confidence}%` }}
                                  />
                                </div>
                                {cond.reason && (
                                  <p className="text-xs text-muted-foreground mt-1">{cond.reason}</p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {(real.supporting_evidence || []).length > 0 && (
                        <div>
                          <h4 className="font-medium mb-2">Supporting Evidence:</h4>
                          <ul className="space-y-1 text-sm text-muted-foreground">
                            {(real.supporting_evidence || []).map((ev: string, i: number) => (
                              <li key={i} className="flex items-start space-x-2">
                                <span className="text-green-600">✓</span>
                                <span>{ev}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {real.recommended_treatment && (
                        <div>
                          <h4 className="font-medium mb-1">Recommended Treatment:</h4>
                          <p className="text-sm text-muted-foreground">{real.recommended_treatment}</p>
                        </div>
                      )}

                      {real.follow_up && (
                        <div>
                          <h4 className="font-medium mb-1">Follow-up:</h4>
                          <p className="text-sm text-muted-foreground">{real.follow_up}</p>
                        </div>
                      )}

                      {real.icd_codes && real.icd_codes.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {real.icd_codes.map((code: string, i: number) => (
                            <Badge key={i} variant="outline" className="font-mono text-xs">{code}</Badge>
                          ))}
                        </div>
                      )}

                      {real.notes && (
                        <div className="p-3 bg-amber-50 rounded border border-amber-200">
                          <p className="text-xs text-amber-700">{real.notes}</p>
                        </div>
                      )}
                    </>
                  )}

                  <div className="text-xs text-muted-foreground border-t pt-2">
                    Completed: {result.timestamp?.toLocaleString()}
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </CardContent>
    </Card>
  );
};

export default ResultsPanel;