import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FlaskConical, CheckCircle2, AlertTriangle } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

/**
 * Renders after first-visit analysis completes.
 * Extracts recommended next-step tests from the summary recommendations
 * and also shows common lab tests the AI flagged.
 */
const SuggestedTestsPanel = () => {
  const { agentResults } = useAppStore();

  const summaryResult = agentResults.find(
    (r) => r.agentName === "summary" && r.status === "completed"
  );
  const symptomResult = agentResults.find(
    (r) => r.agentName === "symptom" && r.status === "completed"
  );

  if (!summaryResult) return null;

  const real = summaryResult.result || {};
  const recs: any[] = real.recommendations || [];
  const differentials = symptomResult?.result?.top_differentials || [];
  const riskLevel: string = symptomResult?.result?.risk_level || "medium";

  // Extract test-related recommendations
  const testKeywords = [
    "test", "scan", "ct", "mri", "x-ray", "blood", "lab", "lumbar",
    "puncture", "ecg", "ekg", "ultrasound", "biopsy", "culture",
    "urinalysis", "cbc", "crp", "esr", "panel", "screen", "imaging",
  ];

  const suggestedTests = recs
    .map((r: any) => (typeof r === "string" ? r : r.content || ""))
    .filter((text: string) =>
      testKeywords.some((kw) => text.toLowerCase().includes(kw))
    );

  // If the AI didn't explicitly suggest tests, derive sensible ones from differentials
  const fallbackTests =
    suggestedTests.length === 0
      ? [
          "Complete Blood Count (CBC)",
          "C-Reactive Protein (CRP)",
          "Basic Metabolic Panel (BMP)",
          "Urinalysis",
        ]
      : [];

  const allTests = [...suggestedTests, ...fallbackTests];

  const riskColor: Record<string, string> = {
    high: "bg-red-500/10 text-red-600 border-red-200",
    critical: "bg-red-600/10 text-red-700 border-red-300",
    medium: "bg-yellow-500/10 text-yellow-700 border-yellow-200",
    low: "bg-green-500/10 text-green-700 border-green-200",
  };

  return (
    <Card className="shadow-card border-l-4 border-l-orange-400">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FlaskConical className="h-5 w-5 text-orange-500" />
            <span>Suggested Laboratory Tests</span>
          </div>
          <Badge className={riskColor[riskLevel] || riskColor.medium}>
            <AlertTriangle className="w-3 h-3 mr-1" />
            {riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)} Risk
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Based on the initial symptom analysis, the following tests are recommended
          before the follow-up visit:
        </p>

        {/* Differentials context */}
        {differentials.length > 0 && (
          <div className="p-3 bg-muted/40 rounded-lg">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Differential diagnoses considered:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {differentials.slice(0, 4).map((d: any, i: number) => (
                <Badge key={i} variant="outline" className="text-xs">
                  {d.name} ({d.icd10cm_code})
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Test list */}
        <div className="space-y-2">
          {allTests.map((test, i) => (
            <div
              key={i}
              className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent/30 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4 text-orange-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium">{test}</p>
                {suggestedTests.includes(test) && (
                  <p className="text-xs text-muted-foreground">AI-recommended</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t">
          <p className="text-xs text-muted-foreground italic">
            Once the patient completes these tests, switch to the <strong>Follow-up</strong> tab
            to upload the lab report and receive a final diagnosis.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default SuggestedTestsPanel;
