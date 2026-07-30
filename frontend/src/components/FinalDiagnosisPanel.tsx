import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  AlertTriangle,
  Pill,
  CalendarClock,
  Microscope,
  FileHeart,
  Download,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useAppStore } from "@/store/useAppStore";
import { generatePdfReport } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

const FinalDiagnosisPanel = () => {
  const { finalDiagnosis, visitRecords, selectedVisitId, labReport } = useAppStore();
  const { toast } = useToast();
  const [sectionsOpen, setSectionsOpen] = useState<Set<string>>(
    new Set(["primary", "lab", "treatment", "followup"])
  );

  if (!finalDiagnosis || finalDiagnosis.error) {
    return null;
  }

  const toggleSection = (key: string) => {
    const next = new Set(sectionsOpen);
    next.has(key) ? next.delete(key) : next.add(key);
    setSectionsOpen(next);
  };

  const primary = finalDiagnosis.final_diagnosis || {};
  const secondary = finalDiagnosis.secondary_diagnoses || [];
  const labInterp = finalDiagnosis.lab_interpretation || [];
  const treatment = finalDiagnosis.treatment_plan || {};
  const followUp = finalDiagnosis.follow_up || {};
  const clinicalNotes = finalDiagnosis.clinical_notes || "";

  const confidenceColor: Record<string, string> = {
    high: "bg-green-500/10 text-green-700 border-green-200",
    medium: "bg-yellow-500/10 text-yellow-700 border-yellow-200",
    low: "bg-red-500/10 text-red-700 border-red-200",
  };

  const handleDownload = async () => {
    try {
      const visit = visitRecords.find((v) => v.id === selectedVisitId);
      const payload: any = {
        summary: {
          patient_summary: `Final Diagnosis: ${primary.primary_diagnosis || "N/A"}`,
          clinical_summary: primary.reasoning || clinicalNotes || "",
          recommendations: [
            ...(treatment.immediate || []).map((c: string) => ({ type: "immediate", content: c })),
            ...(treatment.short_term || []).map((c: string) => ({ type: "short_term", content: c })),
            ...(treatment.long_term || []).map((c: string) => ({ type: "long_term", content: c })),
          ],
          citations: { pmids: [], sources: ["Final Diagnosis Agent"] },
        },
      };
      if (visit) {
        payload.patient_info = {
          patientId: visit.patientCase.patientId,
          age: visit.patientCase.age,
          gender: visit.patientCase.gender,
          medicalHistory: visit.patientCase.medicalHistory,
          currentMedications: visit.patientCase.currentMedications,
          urgency: visit.patientCase.urgency,
          primary_complaint: visit.patientCase.symptoms,
        };
        payload.symptom_analysis = visit.analysisResult?.symptom_analysis;
        payload.treatment = visit.analysisResult?.treatment;
        payload.literature = visit.analysisResult?.literature;
      }

      toast({ title: "Generating PDF", description: "Your report will download shortly." });
      const blob = await generatePdfReport(payload);
      const url = window.URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "final_diagnosis_report.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      toast({ title: "Download Failed", description: err?.message || "Could not generate PDF.", variant: "destructive" });
    }
  };

  // Section helper
  const Section = ({
    id,
    icon: Icon,
    title,
    children,
  }: {
    id: string;
    icon: any;
    title: string;
    children: React.ReactNode;
  }) => {
    const isOpen = sectionsOpen.has(id);
    return (
      <Collapsible open={isOpen} onOpenChange={() => toggleSection(id)}>
        <CollapsibleTrigger className="w-full">
          <div className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/40 transition-colors">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-primary" />
              <span className="font-medium text-sm">{title}</span>
            </div>
            {isOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-2 p-4 bg-muted/20 rounded-lg space-y-3">{children}</div>
        </CollapsibleContent>
      </Collapsible>
    );
  };

  return (
    <Card className="shadow-card border-t-4 border-t-green-500">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-green-600" />
            <span>Final Diagnosis Report</span>
          </div>
          <Button variant="outline" size="sm" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Download PDF
          </Button>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* ── Primary Diagnosis Hero ── */}
        <div className="p-4 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border border-green-200 dark:border-green-800">
          <div className="flex items-start justify-between mb-2">
            <h3 className="text-lg font-bold text-foreground">{primary.primary_diagnosis || "Diagnosis Pending"}</h3>
            <div className="flex items-center gap-2">
              {primary.icd10_code && (
                <Badge variant="outline" className="font-mono text-xs">{primary.icd10_code}</Badge>
              )}
              <Badge className={confidenceColor[primary.confidence] || confidenceColor.medium}>
                {(primary.confidence || "medium").toUpperCase()} confidence
              </Badge>
            </div>
          </div>
          {primary.reasoning && (
            <p className="text-sm text-muted-foreground leading-relaxed">{primary.reasoning}</p>
          )}
        </div>

        {/* ── Secondary Diagnoses ── */}
        {secondary.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Also Consider</p>
            <div className="flex flex-wrap gap-2">
              {secondary.map((d: any, i: number) => (
                <div key={i} className="p-2 rounded-lg border bg-card text-sm">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium">{d.name}</span>
                    {d.icd10_code && <Badge variant="outline" className="font-mono text-[10px]">{d.icd10_code}</Badge>}
                  </div>
                  {d.reasoning && <p className="text-xs text-muted-foreground mt-1">{d.reasoning}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        <Separator />

        {/* ── Lab Interpretation ── */}
        {labInterp.length > 0 && (
          <Section id="lab" icon={Microscope} title={`Lab Interpretation (${labInterp.length} values)`}>
            {labInterp.map((item: any, i: number) => (
              <div key={i} className="p-3 bg-card rounded border">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-sm">{item.test_name}</span>
                  <span className="font-mono text-sm">{item.value}</span>
                </div>
                <p className="text-xs text-muted-foreground">{item.interpretation}</p>
                {item.relevance && (
                  <p className="text-xs text-primary/80 mt-1">↳ {item.relevance}</p>
                )}
              </div>
            ))}
          </Section>
        )}

        {/* ── Treatment Plan ── */}
        <Section id="treatment" icon={Pill} title="Treatment Plan">
          {treatment.immediate?.length > 0 && (
            <div>
              <p className="text-xs font-medium text-red-600 mb-1">Immediate Actions</p>
              <ul className="space-y-1">
                {treatment.immediate.map((a: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-500 mt-0.5 shrink-0" />
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {treatment.short_term?.length > 0 && (
            <div>
              <p className="text-xs font-medium text-yellow-600 mb-1">Short-term</p>
              <ul className="space-y-1">
                {treatment.short_term.map((a: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <span className="text-yellow-500">→</span> {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {treatment.long_term?.length > 0 && (
            <div>
              <p className="text-xs font-medium text-green-600 mb-1">Long-term</p>
              <ul className="space-y-1">
                {treatment.long_term.map((a: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <span className="text-green-500">→</span> {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {treatment.medications?.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Medications</p>
              <div className="space-y-2">
                {treatment.medications.map((med: any, i: number) => (
                  <div key={i} className="p-2 bg-card rounded border">
                    <div className="flex items-center gap-2">
                      <Pill className="h-3.5 w-3.5 text-primary" />
                      <span className="font-medium text-sm">{med.name}</span>
                      {med.dosage && <Badge variant="outline" className="text-[10px]">{med.dosage}</Badge>}
                    </div>
                    {med.rationale && <p className="text-xs text-muted-foreground mt-1">{med.rationale}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>

        {/* ── Follow-up ── */}
        <Section id="followup" icon={CalendarClock} title="Follow-up Plan">
          {followUp.timeline && (
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Next visit: {followUp.timeline}</span>
            </div>
          )}
          {followUp.additional_tests?.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Additional Tests Needed</p>
              <div className="flex flex-wrap gap-1.5">
                {followUp.additional_tests.map((t: string, i: number) => (
                  <Badge key={i} variant="outline" className="text-xs">{t}</Badge>
                ))}
              </div>
            </div>
          )}
          {followUp.red_flags?.length > 0 && (
            <div>
              <p className="text-xs font-medium text-red-600 mb-1">Red Flags to Watch</p>
              <ul className="space-y-1">
                {followUp.red_flags.map((f: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-500 mt-0.5 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        {/* ── Clinical Notes ── */}
        {clinicalNotes && (
          <Section id="notes" icon={FileHeart} title="Clinical Notes">
            <p className="text-sm text-muted-foreground leading-relaxed">{clinicalNotes}</p>
          </Section>
        )}

        <div className="text-xs text-muted-foreground border-t pt-3 italic">
          This is an AI-generated final diagnosis combining first-visit symptom analysis with laboratory results. 
          Always verify with licensed healthcare providers before making clinical decisions.
        </div>
      </CardContent>
    </Card>
  );
};

export default FinalDiagnosisPanel;
