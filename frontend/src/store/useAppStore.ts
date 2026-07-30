import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Session } from '@supabase/supabase-js'

// ═══════════════════════════════════════════
// Type Definitions
// ═══════════════════════════════════════════

export type UserRole = 'doctor' | 'patient'

export interface AppUser {
  id: string
  email: string
  name: string
  role: UserRole
  photo?: string
  profile_completed?: boolean
}

// Timeline event types
export type TimelineEventType =
  | 'visit_started'
  | 'recording_started'
  | 'emr_created'
  | 'test_ordered'
  | 'report_uploaded'
  | 'diagnosis_generated'
  | 'doctor_verified_diagnosis'
  | 'prescription_created'
  | 'recovery_plan_generated'
  | 'recovery_plan_verified'

export interface TimelineEvent {
  id: string
  patientId: string
  eventType: TimelineEventType
  performedBy: string // Doctor ID / Patient ID / 'system'
  timestamp: string
  referenceId: string
  blockchainTxId?: string
  title: string
  description: string
  icon: string
}

export interface PatientInfo {
  id: string
  name: string
  age: number
  gender: string
  dob: string
  bloodGroup: string
  phone: string
  email: string
  photo?: string
  emergencyContact: {
    name: string
    relation: string
    phone: string
  }
  medicalBackground: {
    existingConditions: string[]
    pastSurgeries: string[]
    allergies: string[]
    currentMedications: string[]
    familyHistory: string[]
    lifestyle: {
      smoking: string
      alcohol: string
      activityLevel: string
    }
  }
}

export interface VisitRecord {
  id: string
  patientId: string
  doctorId: string
  dateTime: string
  visitType: 'OPD' | 'Emergency' | 'Follow-up' | 'Telehealth'
  chiefComplaint: string
  audioFilePath?: string
  transcriptText?: string
  sessionDuration?: number
  status: 'in-progress' | 'completed'
}

export interface EMRRecord {
  visitId: string
  soap: {
    subjective: string
    objective: {
      bp: string
      temp: string
      pulse: string
      spo2: string
      weight: string
      height: string
    }
    assessment: string
    plan: string
  }
  extractedData: {
    symptoms: string[]
    allergies: string[]
    medications: string[]
    painScale?: number
    symptomDuration?: string
  }
  blockchainHash: string
  transactionId: string
  timestamp: string
}

export interface TestOrder {
  id: string
  visitId: string
  testType: string
  testName: string
  orderedBy: string
  orderedDate: string
  instructions: string
  status: 'Pending' | 'Report Uploaded' | 'Reviewed by Doctor'
  labCenter?: string
}

export interface LabReport {
  id: string
  testOrderId: string
  uploadedBy: string
  uploadDate: string
  filePath: string
  reportType: string
  keyValues: Record<string, string>
  doctorReviewed: boolean
  doctorNotes?: string
  blockchainHash: string
}

export interface DiagnosisReport {
  id: string
  visitId: string
  possibleConditions: Array<{ name: string; confidence: number }>
  primaryDiagnosis: string
  supportingEvidence: string[]
  icdCodes: string[]
  verificationStatus: 'Pending' | 'Verified' | 'Modified'
  doctorFinalDiagnosis?: string
  doctorNotes?: string
  verifiedDate?: string
  blockchainHash: string
}

export interface Prescription {
  id: string
  visitId: string
  doctorId: string
  date: string
  medicines: Array<{
    name: string
    dosage: string
    frequency: string
    duration: string
    timing: string
    instructions: string
  }>
  blockchainHash: string
}

export interface RecoveryPlan {
  id: string
  visitId: string
  diagnosisId: string
  diet: {
    toEat: string[]
    toAvoid: string[]
    mealTiming: string[]
  }
  lifestyle: {
    exercise: string[]
    sleep: string[]
    restrictions: string[]
  }
  dosAndDonts: {
    dos: string[]
    donts: string[]
  }
  followUpSchedule: string[]
  verificationStatus: 'Pending' | 'Verified' | 'Modified'
  doctorModifications?: string
  blockchainHash: string
}

// ═══════════════════════════════════════════
// Agent/Analysis Types (from original)
// ═══════════════════════════════════════════

interface PatientCase {
  patientId: string
  age: number
  gender: string
  symptoms: string
  medicalHistory: string
  currentMedications: string | string[]
  urgency: 'low' | 'medium' | 'high' | 'critical'
}

interface AgentResult {
  agentName: string
  status: 'pending' | 'running' | 'completed' | 'error'
  result?: any
  timestamp?: Date
}

// ═══════════════════════════════════════════
// App State
// ═══════════════════════════════════════════

interface AppState {
  // Auth
  user: AppUser | null
  session: Session | null
  isAuthenticated: boolean
  setAuth: (user: AppUser | null, session: Session | null) => void
  clearAuth: () => void

  // Dashboard stats
  stats: {
    activeAgents: number
    completedCases: number
    casesAnalyzed: number
    progress: number
    totalAnalysisTime: number
  }
  updateStats: (updates: Partial<AppState['stats']>) => void
  incrementCompletedCases: () => void
  incrementCasesAnalyzed: () => void

  // Case state (doctor analysis flow)
  currentCase: PatientCase | null
  setCurrentCase: (c: PatientCase) => void

  // Analysis state
  agentResults: AgentResult[]
  analysisInProgress: boolean
  setAnalysisInProgress: (v: boolean) => void
  updateAgentResult: (name: string, status: AgentResult['status'], result?: any) => void
  clearResults: () => void

  // Doctor portal state
  selectedPatientId: string | null
  setSelectedPatientId: (id: string | null) => void
  activeSection: string
  setActiveSection: (s: string) => void

  // Conversation transcript (persisted for EMR)
  conversationTranscript: {
    segments: { text: string; timestamp: string; confidence: number }[]
    fullText: string
    recordedAt: string | null
    duration: number
    language: string
  } | null
  conversationAnalysis: any | null
  setConversationTranscript: (t: AppState['conversationTranscript']) => void
  setConversationAnalysis: (a: any) => void
  clearConversation: () => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Auth
      user: null,
      session: null,
      isAuthenticated: false,
      setAuth: (user, session) => set({ user, session, isAuthenticated: !!user }),
      clearAuth: () => set({ user: null, session: null, isAuthenticated: false }),

      // Stats
      stats: {
        activeAgents: 5,
        completedCases: 0,
        casesAnalyzed: 0,
        progress: 0,
        totalAnalysisTime: 0,
      },
      updateStats: (updates) => set((s) => ({
        stats: { ...s.stats, ...updates },
      })),
      incrementCompletedCases: () => set((s) => ({
        stats: { ...s.stats, completedCases: s.stats.completedCases + 1 },
      })),
      incrementCasesAnalyzed: () => set((s) => ({
        stats: { ...s.stats, casesAnalyzed: s.stats.casesAnalyzed + 1 },
      })),

      // Case
      currentCase: null,
      setCurrentCase: (currentCase) => set({ currentCase }),

      // Analysis
      agentResults: [],
      analysisInProgress: false,
      setAnalysisInProgress: (analysisInProgress) => set({ analysisInProgress }),
      updateAgentResult: (agentName, status, result) =>
        set((state) => {
          const idx = state.agentResults.findIndex((ar) => ar.agentName === agentName)
          const newResult: AgentResult = { agentName, status, result, timestamp: new Date() }
          if (idx >= 0) {
            const copy = [...state.agentResults]
            copy[idx] = newResult
            return { agentResults: copy }
          }
          return { agentResults: [...state.agentResults, newResult] }
        }),
      clearResults: () => set({ agentResults: [] }),

      selectedPatientId: null,
      setSelectedPatientId: (id) => set({ selectedPatientId: id }),
      activeSection: 'overview',
      setActiveSection: (s) => set({ activeSection: s }),

      // Conversation
      conversationTranscript: null,
      conversationAnalysis: null,
      setConversationTranscript: (conversationTranscript) => set({ conversationTranscript }),
      setConversationAnalysis: (conversationAnalysis) => set({ conversationAnalysis }),
      clearConversation: () => set({ conversationTranscript: null, conversationAnalysis: null }),
    }),
    {
      name: 'cavista-emr-storage',
      partialize: (state) => ({
        user: state.user,
        session: state.session,
        isAuthenticated: state.isAuthenticated,
        stats: state.stats,
        conversationTranscript: state.conversationTranscript,
        conversationAnalysis: state.conversationAnalysis,
      }),
    }
  )
)