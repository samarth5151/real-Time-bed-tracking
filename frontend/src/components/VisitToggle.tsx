import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Stethoscope, RotateCcw } from "lucide-react";
import { useAppStore, VisitMode } from "@/store/useAppStore";

const VisitToggle = () => {
  const { visitMode, setVisitMode, visitRecords } = useAppStore();

  const modes: { key: VisitMode; label: string; icon: any; desc: string }[] = [
    {
      key: "first-visit",
      label: "New Visit",
      icon: Stethoscope,
      desc: "Symptom analysis & suggested tests",
    },
    {
      key: "revisit",
      label: "Follow-up",
      icon: RotateCcw,
      desc: "Upload reports & final diagnosis",
    },
  ];

  return (
    <Card className="shadow-card">
      <CardContent className="p-2">
        <div className="flex gap-2">
          {modes.map((m) => {
            const active = visitMode === m.key;
            return (
              <button
                key={m.key}
                className={`flex-1 relative rounded-lg px-4 py-3 flex items-center gap-3 transition-all ${
                  active
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "hover:bg-accent/60 text-foreground"
                }`}
                onClick={() => setVisitMode(m.key)}
              >
                <div className={`p-2 rounded-md ${active ? "bg-white/20" : "bg-muted"}`}>
                  <m.icon className="h-4 w-4" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold">{m.label}</div>
                  <div className={`text-xs ${active ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                    {m.desc}
                  </div>
                </div>
                {m.key === "revisit" && visitRecords.length > 0 && (
                  <Badge
                    className={`absolute -top-1.5 -right-1.5 h-5 min-w-[20px] p-0 flex items-center justify-center text-[10px] ${
                      active ? "bg-white text-primary" : "bg-orange-500 text-white"
                    }`}
                  >
                    {visitRecords.length}
                  </Badge>
                )}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default VisitToggle;
