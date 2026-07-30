import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Stethoscope,
    BookOpen,
    Search,
    Pill,
    FileText,
    Activity,
    Mic,
    TestTube2
} from "lucide-react";

const AIAgentsPanel = () => {
    const agents = [
        {
            id: "conversation",
            name: "Conversation Extractor",
            description: "Extracts clinical entities from patient-doctor transcripts",
            icon: Mic,
            status: "active",
            color: "#7c3aed"
        },
        {
            id: "report",
            name: "Report Reader",
            description: "Reads and extracts values from lab reports using OCR",
            icon: TestTube2,
            status: "active",
            color: "#2563eb"
        },
        {
            id: "symptom",
            name: "Symptom Analyzer",
            description: "Analyzes patient symptoms to identify potential conditions",
            icon: Stethoscope,
            status: "active",
            color: "#2563eb"
        },
        {
            id: "literature",
            name: "Literature Agent",
            description: "Searches medical literature and PubMed for relevant research",
            icon: BookOpen,
            status: "active",
            color: "#0891b2"
        },
        {
            id: "case",
            name: "Case Matcher",
            description: "Matches patient cases with similar historical cases",
            icon: Search,
            status: "active",
            color: "#374151"
        },
        {
            id: "treatment",
            name: "Treatment Agent",
            description: "Suggests treatment options based on analysis results",
            icon: Pill,
            status: "active",
            color: "#16a34a"
        },
        {
            id: "summary",
            name: "Summarizer Agent",
            description: "Creates comprehensive summary of all findings",
            icon: FileText,
            status: "active",
            color: "#d97706"
        },
    ];

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active': return 'bg-green-500 text-white';
            case 'inactive': return 'bg-gray-200 text-gray-600';
            default: return 'bg-gray-200 text-gray-600';
        }
    };

    return (
        <Card className="shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                    <Activity className="h-5 w-5 text-blue-600" />
                    <span>AI Agents</span>
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                {agents.map((agent) => (
                    <div
                        key={agent.id}
                        className="flex items-start space-x-3 p-3 rounded-lg border bg-white hover:bg-gray-50 transition-colors"
                    >
                        <div className="p-2 rounded-md flex items-center justify-center" style={{ background: agent.color }}>
                            <agent.icon className="h-4 w-4 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                                <h4 className="font-medium text-sm text-gray-900">
                                    {agent.name}
                                </h4>
                                <Badge className={getStatusColor(agent.status)} variant="secondary">
                                    {agent.status}
                                </Badge>
                            </div>
                            <p className="text-xs text-gray-500">
                                {agent.description}
                            </p>
                        </div>
                    </div>
                ))}
            </CardContent>
        </Card>
    );
};

export default AIAgentsPanel;
