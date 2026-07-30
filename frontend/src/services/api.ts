import axios from 'axios'
import { supabase } from '@/integrations/supabase/client'
import { config } from '@/config'

// Dev-auth bypass is enabled only when devAuth is true in config
const USE_DEV_AUTH = config.devAuth

// API base URL: set VITE_API_URL in .env.production to your Render backend URL
const API_BASE_URL = import.meta.env.VITE_API_URL || (
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:8000'
    : ''
)

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 180000, // 3 minutes - orchestrator needs time for multiple AI agent calls
  headers: {
    'Content-Type': 'application/json'
  }
})

// Request interceptor to add auth token if available (skip in dev-auth mode)
if (!USE_DEV_AUTH) {
  api.interceptors.request.use(async (config) => {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`
    }
    return config
  })
}

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.data || error.message)
    return Promise.reject(error)
  }
)

export interface PatientData {
  patientId: string
  age: number
  gender: string
  symptoms: string
  medicalHistory: string
  currentMedications: string
  urgency: string
}

export interface AnalysisResult {
  agentName: string
  status: string
  result: any
  timestamp: string
}

// Main analysis endpoint
export const analyzePatientCase = async (patientData: PatientData) => {
  const response = await api.post('/analyze', patientData)
  return response.data
}

// Generate PDF report
export const generatePdfReport = async (analysisPayload: any) => {
  const response = await api.post('/generate-pdf', analysisPayload, {
    responseType: 'blob'
  })
  return response.data as Blob
}

// Individual agent endpoints (aligned with backend FastAPI routes)
export const callSymptomAgent = async (payload: Partial<PatientData>) => {
  const response = await api.post('/symptom-analyzer', payload)
  return response.data
}

export const callLiteratureAgent = async (payload: Partial<PatientData>) => {
  const response = await api.post('/literature', payload)
  return response.data
}

export const callCaseAgent = async (payload: Partial<PatientData>) => {
  const response = await api.post('/case-matcher', payload)
  return response.data
}

export const callTreatmentAgent = async (payload: Partial<PatientData>) => {
  const response = await api.post('/treatment', payload)
  return response.data
}

export const callSummaryAgent = async (payload: Partial<PatientData>) => {
  const response = await api.post('/summary', payload)
  return response.data
}

// Multilingual conversation processing (Gemini-powered)
export const processConversation = async (transcript: string, languageHint?: string) => {
  const response = await api.post('/process-conversation', { transcript, language_hint: languageHint })
  return response.data
}

// Auth functions using Supabase
export const loginUser = async (email: string, password: string) => {
  if (USE_DEV_AUTH) {
    const name = email?.split?.('@')?.[0] || 'Dev User'
    return {
      user: { id: 'dev-user-1', email, name },
      session: null as any
    }
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) throw error

  return {
    user: {
      id: data.user!.id,
      email: data.user!.email!,
      name: data.user!.user_metadata?.name || data.user!.email!.split('@')[0]
    },
    session: data.session
  }
}

export const signupUser = async (email: string, password: string, name: string) => {
  if (USE_DEV_AUTH) {
    return {
      user: { id: 'dev-user-1', email, name: name || (email?.split?.('@')?.[0] || 'Dev User') },
      session: null as any
    }
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name: name,
      },
      emailRedirectTo: `${window.location.origin}/`
    }
  })

  if (error) throw error

  return {
    user: {
      id: data.user!.id,
      email: data.user!.email!,
      name: name
    },
    session: data.session
  }
}

export const signInWithProvider = async (provider: 'google' | 'github') => {
  if (USE_DEV_AUTH) {
    // In dev-auth mode, simulate a provider sign-in by returning immediately
    return { provider, url: null }
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}/dashboard`
    }
  })

  if (error) throw error
  return data
}

export const signOut = async () => {
  if (USE_DEV_AUTH) return
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// ═══════════════════════════════════════════════════════
// MONGODB-BACKED AUTH ENDPOINTS
// ═══════════════════════════════════════════════════════

const DB_BASE_URL = import.meta.env.VITE_API_URL || (
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:8000'
    : ''
)

async function dbFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${DB_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  })
  if (!res.ok) {
    let msg = `API error ${res.status}`
    try {
      const json = await res.json()
      msg = json.detail || json.error || msg
    } catch { /* ignore */ }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

export interface DBLoginResponse {
  success: boolean
  user_id: string
  name: string
  email: string
  role: 'doctor' | 'patient'
  profile_completed?: boolean
}

export interface RegisterDoctorPayload {
  full_name: string
  email: string
  password: string
  specialization?: string
  hospital_name?: string
  qualification?: string[]
  years_of_experience?: number
  gender?: string
  contact?: string
  registration_number?: string
  department?: string
}

export interface RegisterPatientPayload {
  full_name: string
  email: string
  password: string
  date_of_birth?: string
  gender?: string
  blood_group?: string
  contact?: string
  city?: string
  state?: string
  existing_conditions?: string[]
  medicine_allergies?: string[]
  emergency_name?: string
  emergency_relation?: string
  emergency_contact?: string
}

// DB Auth
export const dbLogin = (email: string, password: string, role: 'doctor' | 'patient') =>
  dbFetch<DBLoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, role }),
  })

export const dbRegisterDoctor = (data: RegisterDoctorPayload) =>
  dbFetch<{ success: boolean; doctor_id: string; name: string; role: string }>('/auth/register/doctor', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const dbRegisterPatient = (data: RegisterPatientPayload) =>
  dbFetch<{ success: boolean; patient_id: string; name: string; role: string }>('/auth/register/patient', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const dbGetDoctor = (doctorId: string) =>
  dbFetch<Record<string, unknown>>(`/auth/doctor/${doctorId}`)

export const dbGetPatient = (patientId: string) =>
  dbFetch<Record<string, unknown>>(`/auth/patient/${patientId}`)

export const dbGetAllPatients = () =>
  dbFetch<{ patients: any[] }>('/auth/patients')

export const dbUpdatePatient = (patientId: string, data: Record<string, unknown>) =>
  dbFetch<{ success: boolean }>(`/auth/patient/update/${patientId}`, {
    method: 'POST', body: JSON.stringify(data)
  })

export const dbUpdateDoctor = (doctorId: string, data: Record<string, unknown>) =>
  dbFetch<{ success: boolean }>(`/auth/doctor/update/${doctorId}`, {
    method: 'POST', body: JSON.stringify(data)
  })

// Consultations
export const dbCreateConsultation = (payload: {
  patient_id: string; doctor_id: string; visit_type?: string; chief_complaint?: string
}) =>
  dbFetch<{ success: boolean; consultation_id: string }>('/consultations/create', {
    method: 'POST', body: JSON.stringify(payload)
  })

export const dbGetActiveConsultations = (doctorId?: string) =>
  dbFetch<{ consultations: unknown[] }>(`/consultations/active${doctorId ? `?doctor_id=${doctorId}` : ''}`)

// EMR
export const dbCreateEMR = (payload: {
  consultation_id: string; patient_id: string; doctor_id: string;
  chief_complaint?: string; soap?: Record<string, string>; extracted_data?: Record<string, unknown>
}) =>
  dbFetch<{ success: boolean; emr_id: string; blockchain_hash: string; tx_id: string }>('/emr/create', {
    method: 'POST', body: JSON.stringify(payload)
  })

export const dbGetPatientEMRs = (patientId: string) =>
  dbFetch<{ emrs: unknown[] }>(`/emr/patient/${patientId}`)

export const dbVerifyEMR = (emrId: string) =>
  dbFetch<{ status: string; match: boolean }>(`/emr/verify/${emrId}`)

export const dbAppendEMR = (emrId: string, data: Record<string, unknown>) =>
  dbFetch<{ success: boolean; blockchain_hash: string; tx_id: string }>(`/emr/append/${emrId}`, {
    method: 'POST',
    body: JSON.stringify(data),
  })

// Diagnosis
export const dbCreateDiagnosis = (payload: {
  consultation_id: string; patient_id: string; doctor_id: string;
  possible_conditions: { name: string; confidence: number; icd_code?: string }[];
  primary_diagnosis: string; supporting_evidence: string[]
}) =>
  dbFetch<{ success: boolean; diagnosis_id: string; blockchain_hash: string }>('/diagnosis/create', {
    method: 'POST', body: JSON.stringify(payload)
  })

export const dbVerifyDiagnosis = (diagId: string, doctorFinal: string, notes: string) =>
  dbFetch<{ success: boolean }>(`/diagnosis/verify/${diagId}`, {
    method: 'POST',
    body: JSON.stringify({ doctor_final_diagnosis: doctorFinal, doctor_notes: notes })
  })

export const dbSaveDoctorSuggestion = (diagId: string, doctorNotes: string, doctorFinalDiagnosis: string = '') =>
  dbFetch<{ success: boolean; status: string }>(`/diagnosis/suggest/${diagId}`, {
    method: 'POST',
    body: JSON.stringify({ doctor_notes: doctorNotes, doctor_final_diagnosis: doctorFinalDiagnosis })
  })

export const dbGetPatientDiagnoses = (patientId: string) =>
  dbFetch<{ diagnoses: unknown[] }>(`/diagnosis/patient/${patientId}`)

export const dbGetPendingDiagnoses = (doctorId?: string) =>
  dbFetch<{ diagnoses: unknown[] }>(`/diagnosis/pending${doctorId ? `?doctor_id=${doctorId}` : ''}`)

// Prescriptions
export const dbCreatePrescription = (payload: {
  consultation_id: string; patient_id: string; doctor_id: string;
  medicines: { name: string; dosage: string; frequency: string; duration: string; timing?: string }[]
}) =>
  dbFetch<{ success: boolean; prescription_id: string; blockchain_hash: string }>('/prescriptions/create', {
    method: 'POST', body: JSON.stringify(payload)
  })

export const dbGetPatientPrescriptions = (patientId: string) =>
  dbFetch<{ prescriptions: unknown[] }>(`/prescriptions/patient/${patientId}`)

// Recovery Plans
export const dbCreateRecoveryPlan = (payload: Record<string, unknown>) =>
  dbFetch<{ success: boolean; plan_id: string; blockchain_hash: string }>('/recovery/create', {
    method: 'POST', body: JSON.stringify(payload)
  })

export const dbVerifyRecoveryPlan = (planId: string) =>
  dbFetch<{ status: string }>(`/recovery/verify/${planId}`, { method: 'POST' })

export const dbGetPatientRecoveryPlans = (patientId: string) =>
  dbFetch<{ plans: unknown[] }>(`/recovery/patient/${patientId}`)

export const dbGetPendingRecoveryPlans = (doctorId?: string) =>
  dbFetch<{ plans: any[] }>(`/recovery/pending${doctorId ? `?doctor_id=${doctorId}` : ''}`)

// Lab Reports
export const dbGetPatientReports = (patientId: string) =>
  dbFetch<{ reports: unknown[] }>(`/reports/patient/${patientId}`)

export const dbGetUnreviewedReports = (doctorId?: string) =>
  dbFetch<{ reports: unknown[] }>(`/reports/unreviewed${doctorId ? `?doctor_id=${doctorId}` : ''}`)

export const dbMarkReportReviewed = (reportId: string, notes: string = '') =>
  dbFetch<{ status: string }>(`/reports/review/${reportId}`, {
    method: 'POST', body: JSON.stringify({ doctor_notes: notes })
  })

export const dbUploadReport = async (
  file: File, patientId: string = '', consultationId: string = '', testOrderId: string = ''
) => {
  const formData = new FormData()
  formData.append('file', file)
  const url = `${DB_BASE_URL}/upload-report?patient_id=${patientId}&consultation_id=${consultationId}&test_order_id=${testOrderId}`
  const res = await fetch(url, { method: 'POST', body: formData })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as Record<string, string>
    throw new Error(err.error || 'Upload failed')
  }
  return res.json()
}
// Consultations
export const dbCompleteConsultation = (conId: string) =>
  dbFetch<{ success: boolean; status: string }>(`/consultations/complete/${conId}`, { method: 'POST' })

// Blockchain Verification
export const dbVerifyBlockchainHash = (recordId: string) =>
  dbFetch<{ record_id: string; hash: string; tx_id: string; verified: boolean; status: string; timestamp: string }>(
    `/blockchain/verify/${recordId}`
  )

// Seed Data
export const dbSeedData = () =>
  dbFetch<{ success: boolean; message: string }>('/system/seed', { method: 'POST' })

// Full Patient Record (medical timeline)
export const dbGetFullPatientRecord = (patientId: string) =>
  dbFetch<{ patient: unknown; timeline: unknown[] }>(`/patient-record/${patientId}`)

// Health Check
export const dbHealthCheck = () =>
  dbFetch<{ status: string; db: boolean; timestamp: string }>('/health')

// ─── Pipeline 1: Process audio via Gemini ────────────────
export const processAudioFile = async (audioBlob: Blob, mimeType: string = "audio/webm"): Promise<any> => {
  const formData = new FormData()
  formData.append("audio", new File([audioBlob], "recording.webm", { type: mimeType }))
  const res = await fetch(`${DB_BASE_URL}/process-audio`, { method: "POST", body: formData })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as any
    throw new Error(err.error || `Audio processing failed (${res.status})`)
  }
  return res.json()
}

// ─── Pipeline 1: Process raw transcript ─────────────────
export const processTranscript = async (transcript: string, tokens: any[] = []): Promise<any> => {
  const res = await fetch(`${DB_BASE_URL}/api/process-transcript`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, tokens }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as any
    throw new Error(err.error || `Transcript processing failed (${res.status})`)
  }
  return res.json()
}

// ─── Pipeline 2: SSE streaming analyze ──────────────────
export type AgentSSEEvent =
  | { type: "agent_start"; agent: string; label: string; description: string }
  | { type: "agent_done";  agent: string; label: string; result: any; full_state: any }
  | { type: "agent_error"; agent: string; label: string; message: string }
  | { type: "complete";    full_state: any }
  | { type: "error";       message: string }

export const streamAgentAnalysis = async (
  payload: Record<string, any>,
  onEvent: (event: AgentSSEEvent) => void,
  signal?: AbortSignal,
): Promise<void> => {
  const res = await fetch(`${DB_BASE_URL}/api/analyze-stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as any
    throw new Error(err.error || `Stream failed (${res.status})`)
  }
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split("\n")
    buffer = lines.pop() || ""
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue
      const dataStr = line.slice(6).trim()
      if (!dataStr) continue
      try { onEvent(JSON.parse(dataStr) as AgentSSEEvent) } catch { /* skip */ }
    }
  }
}

export default api