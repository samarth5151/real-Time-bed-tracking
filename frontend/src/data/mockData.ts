// ═══════════════════════════════════════════════════════
// CAVISTA Smart EMR · Demo/Mock Data
// All data follows timeline-based storage architecture
// ═══════════════════════════════════════════════════════

import type {
    PatientInfo,
    VisitRecord,
    EMRRecord,
    TestOrder,
    LabReport,
    DiagnosisReport,
    Prescription,
    RecoveryPlan,
    TimelineEvent,
} from '@/store/useAppStore'

// ── Helper: generate fake blockchain hash ──
const hash = (seed: string) =>
    '0x' +
    Array.from(seed)
        .reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0)
        .toString(16)
        .replace('-', 'a')
        .padEnd(12, 'f') +
    'b3c8e2a1d9f4'

// ══════════════════════════════
// PATIENTS
// ══════════════════════════════
export const demoPatients: PatientInfo[] = [
    {
        id: 'PAT-00123',
        name: 'Rajesh Kumar',
        age: 42,
        gender: 'Male',
        dob: '1984-03-15',
        bloodGroup: 'B+',
        phone: '+91 98765 43210',
        email: 'rajesh.kumar@gmail.com',
        emergencyContact: {
            name: 'Sunita Kumar',
            relation: 'Spouse',
            phone: '+91 98765 43211',
        },
        medicalBackground: {
            existingConditions: ['Type 2 Diabetes', 'Hypertension'],
            pastSurgeries: ['Appendectomy (2015)'],
            allergies: ['Penicillin', 'Dust mites'],
            currentMedications: ['Metformin 500mg', 'Amlodipine 5mg'],
            familyHistory: ['Father: Heart Disease', 'Mother: Diabetes'],
            lifestyle: {
                smoking: 'Non-smoker',
                alcohol: 'Occasional',
                activityLevel: 'Moderate',
            },
        },
    },
    {
        id: 'PAT-00456',
        name: 'Priya Sharma',
        age: 28,
        gender: 'Female',
        dob: '1997-11-08',
        bloodGroup: 'O+',
        phone: '+91 87654 32109',
        email: 'priya.sharma@outlook.com',
        emergencyContact: {
            name: 'Amit Sharma',
            relation: 'Brother',
            phone: '+91 87654 32100',
        },
        medicalBackground: {
            existingConditions: ['Asthma (mild)'],
            pastSurgeries: [],
            allergies: ['Sulfa drugs', 'Peanuts'],
            currentMedications: ['Salbutamol inhaler PRN'],
            familyHistory: ['Mother: Asthma', 'Grandfather: COPD'],
            lifestyle: {
                smoking: 'Non-smoker',
                alcohol: 'Never',
                activityLevel: 'Active',
            },
        },
    },
    {
        id: 'PAT-00789',
        name: 'Arjun Patel',
        age: 55,
        gender: 'Male',
        dob: '1970-07-22',
        bloodGroup: 'A+',
        phone: '+91 76543 21098',
        email: 'arjun.patel@yahoo.com',
        emergencyContact: {
            name: 'Meera Patel',
            relation: 'Spouse',
            phone: '+91 76543 21099',
        },
        medicalBackground: {
            existingConditions: ['Coronary Artery Disease', 'Hyperlipidemia'],
            pastSurgeries: ['Angioplasty (2022)'],
            allergies: ['Aspirin'],
            currentMedications: ['Atorvastatin 20mg', 'Clopidogrel 75mg', 'Ramipril 5mg'],
            familyHistory: ['Father: MI at 60', 'Brother: Hypertension'],
            lifestyle: {
                smoking: 'Ex-smoker (quit 2020)',
                alcohol: 'Never',
                activityLevel: 'Low',
            },
        },
    },
    {
        id: 'PAT-01001',
        name: 'Neha Gupta',
        age: 35,
        gender: 'Female',
        dob: '1990-05-12',
        bloodGroup: 'AB-',
        phone: '+91 99887 76655',
        email: 'neha.gupta@gmail.com',
        emergencyContact: {
            name: 'Vikram Gupta',
            relation: 'Spouse',
            phone: '+91 99887 76656',
        },
        medicalBackground: {
            existingConditions: ['Migraine'],
            pastSurgeries: [],
            allergies: [],
            currentMedications: ['Sumatriptan PRN'],
            familyHistory: ['Mother: Migraine'],
            lifestyle: {
                smoking: 'Non-smoker',
                alcohol: 'Occasional',
                activityLevel: 'Active',
            },
        },
    },
]

// ══════════════════════════════
// VISITS
// ══════════════════════════════
export const demoVisits: VisitRecord[] = [
    {
        id: 'VIS-10001',
        patientId: 'PAT-00123',
        doctorId: 'DOC-001',
        dateTime: '2026-02-21T10:30:00',
        visitType: 'OPD',
        chiefComplaint: 'High fever and body aches for 3 days, platelet count concern',
        transcriptText:
            'Patient reports high fever since 3 days, severe body aches, headache behind the eyes. No bleeding. Reports nausea. Has been taking paracetamol without relief. Lives in area with recent dengue outbreak reports.',
        sessionDuration: 15,
        status: 'completed',
    },
    {
        id: 'VIS-10002',
        patientId: 'PAT-00456',
        doctorId: 'DOC-001',
        dateTime: '2026-02-21T11:15:00',
        visitType: 'OPD',
        chiefComplaint: 'Persistent cough and wheezing for 1 week',
        transcriptText:
            'Patient complains of persistent dry cough for 1 week, worse at night. Mild wheezing noted. Using salbutamol inhaler more frequently. No fever. History of exposure to cold air during morning jog.',
        sessionDuration: 12,
        status: 'completed',
    },
    {
        id: 'VIS-10003',
        patientId: 'PAT-00789',
        doctorId: 'DOC-001',
        dateTime: '2026-02-20T14:00:00',
        visitType: 'Follow-up',
        chiefComplaint: 'Routine cardiac follow-up, reports occasional chest tightness',
        transcriptText:
            'Patient here for routine follow-up post-angioplasty. Reports occasional chest tightness during exertion. No radiating pain. Compliance with medications good. Stress test due.',
        sessionDuration: 20,
        status: 'completed',
    },
    {
        id: 'VIS-10004',
        patientId: 'PAT-01001',
        doctorId: 'DOC-001',
        dateTime: '2026-02-21T14:30:00',
        visitType: 'OPD',
        chiefComplaint: 'Severe headache with visual disturbances',
        status: 'in-progress',
    },
]

// ══════════════════════════════
// EMR RECORDS
// ══════════════════════════════
export const demoEMRs: EMRRecord[] = [
    {
        visitId: 'VIS-10001',
        soap: {
            subjective:
                'Patient reports high-grade fever (102-103°F) for 3 days, severe retro-orbital headache, myalgia, and arthralgia. Nausea present, no vomiting. Taking paracetamol with minimal relief. Lives in dengue-prone area.',
            objective: {
                bp: '110/70 mmHg',
                temp: '102.4°F',
                pulse: '98 bpm',
                spo2: '97%',
                weight: '78 kg',
                height: '175 cm',
            },
            assessment:
                'Suspected Dengue Fever with possible thrombocytopenia. Differential: Viral fever, Chikungunya',
            plan: 'Order CBC with platelet count, Dengue NS1 Antigen, Dengue IgM/IgG. Advise ORS and paracetamol. Avoid NSAIDs. Monitor for warning signs.',
        },
        extractedData: {
            symptoms: ['High fever', 'Retro-orbital headache', 'Body aches', 'Nausea', 'Arthralgia'],
            allergies: ['Penicillin'],
            medications: ['Paracetamol', 'Metformin 500mg', 'Amlodipine 5mg'],
            painScale: 7,
            symptomDuration: '3 days',
        },
        blockchainHash: hash('EMR-VIS-10001'),
        transactionId: 'TX-' + hash('EMR-TX-10001').slice(2, 14),
        timestamp: '2026-02-21T10:45:00',
    },
    {
        visitId: 'VIS-10002',
        soap: {
            subjective:
                'Persistent dry cough for 1 week, worse at night. Increased wheeze. No fever or sputum. Cold air exposure trigger. Using more rescue inhaler.',
            objective: {
                bp: '118/76 mmHg',
                temp: '98.2°F',
                pulse: '82 bpm',
                spo2: '96%',
                weight: '56 kg',
                height: '162 cm',
            },
            assessment:
                'Acute asthma exacerbation triggered by cold air. Mild persistent category.',
            plan: 'Add inhaled corticosteroid (Budesonide 200mcg). Continue Salbutamol PRN. Peak flow monitoring. Chest X-Ray if no improvement in 5 days.',
        },
        extractedData: {
            symptoms: ['Dry cough', 'Wheezing', 'Nocturnal worsening'],
            allergies: ['Sulfa drugs', 'Peanuts'],
            medications: ['Salbutamol inhaler'],
            painScale: 3,
            symptomDuration: '1 week',
        },
        blockchainHash: hash('EMR-VIS-10002'),
        transactionId: 'TX-' + hash('EMR-TX-10002').slice(2, 14),
        timestamp: '2026-02-21T11:30:00',
    },
]

// ══════════════════════════════
// TEST ORDERS
// ══════════════════════════════
export const demoTestOrders: TestOrder[] = [
    {
        id: 'TEST-001',
        visitId: 'VIS-10001',
        testType: 'Blood Test',
        testName: 'Complete Blood Count (CBC)',
        orderedBy: 'DOC-001',
        orderedDate: '2026-02-21T10:46:00',
        instructions: 'No fasting required.',
        status: 'Report Uploaded',
        labCenter: 'Apollo Diagnostics',
    },
    {
        id: 'TEST-002',
        visitId: 'VIS-10001',
        testType: 'Blood Test',
        testName: 'Dengue NS1 Antigen',
        orderedBy: 'DOC-001',
        orderedDate: '2026-02-21T10:46:00',
        instructions: 'No fasting required.',
        status: 'Report Uploaded',
        labCenter: 'Apollo Diagnostics',
    },
    {
        id: 'TEST-003',
        visitId: 'VIS-10001',
        testType: 'Blood Test',
        testName: 'Dengue IgM/IgG Antibody',
        orderedBy: 'DOC-001',
        orderedDate: '2026-02-21T10:46:00',
        instructions: 'No fasting required.',
        status: 'Pending',
        labCenter: 'Apollo Diagnostics',
    },
    {
        id: 'TEST-004',
        visitId: 'VIS-10002',
        testType: 'X-Ray',
        testName: 'Chest X-Ray (PA View)',
        orderedBy: 'DOC-001',
        orderedDate: '2026-02-21T11:35:00',
        instructions: 'Remove metallic objects from chest area.',
        status: 'Pending',
        labCenter: 'City Scan Center',
    },
    {
        id: 'TEST-005',
        visitId: 'VIS-10003',
        testType: 'ECG',
        testName: 'Stress ECG (TMT)',
        orderedBy: 'DOC-001',
        orderedDate: '2026-02-20T14:15:00',
        instructions: 'Wear comfortable shoes. Light meal 2 hours before. Continue all medications.',
        status: 'Report Uploaded',
        labCenter: 'HeartCare Diagnostics',
    },
    {
        id: 'TEST-006',
        visitId: 'VIS-10003',
        testType: 'Blood Test',
        testName: 'Lipid Profile',
        orderedBy: 'DOC-001',
        orderedDate: '2026-02-20T14:15:00',
        instructions: '12-hour fasting required.',
        status: 'Report Uploaded',
        labCenter: 'Apollo Diagnostics',
    },
]

// ══════════════════════════════
// LAB REPORTS
// ══════════════════════════════
export const demoLabReports: LabReport[] = [
    {
        id: 'RPT-001',
        testOrderId: 'TEST-001',
        uploadedBy: 'PAT-00123',
        uploadDate: '2026-02-22T14:00:00',
        filePath: '/reports/cbc_pat123.pdf',
        reportType: 'Blood Report',
        keyValues: {
            Hemoglobin: '13.2 g/dL',
            'WBC Count': '4,200 /μL',
            'Platelet Count': '82,000 /μL ↓',
            Hematocrit: '39.5%',
            RBC: '4.8 million/μL',
        },
        doctorReviewed: true,
        doctorNotes: 'Thrombocytopenia noted. Platelet count critically low. Consistent with dengue. Monitor every 12 hours.',
        blockchainHash: hash('RPT-001'),
    },
    {
        id: 'RPT-002',
        testOrderId: 'TEST-002',
        uploadedBy: 'PAT-00123',
        uploadDate: '2026-02-22T14:05:00',
        filePath: '/reports/dengue_ns1_pat123.pdf',
        reportType: 'Blood Report',
        keyValues: {
            'NS1 Antigen': 'POSITIVE',
            Method: 'ELISA',
        },
        doctorReviewed: true,
        doctorNotes: 'NS1 positive confirms acute dengue infection.',
        blockchainHash: hash('RPT-002'),
    },
    {
        id: 'RPT-003',
        testOrderId: 'TEST-005',
        uploadedBy: 'PAT-00789',
        uploadDate: '2026-02-21T10:00:00',
        filePath: '/reports/tmt_pat789.pdf',
        reportType: 'ECG Report',
        keyValues: {
            'TMT Result': 'Negative for ischemia',
            'Max Heart Rate Achieved': '142 bpm (86% target)',
            'Exercise Duration': '8 min 30 sec',
            'BP Response': 'Normal',
        },
        doctorReviewed: true,
        doctorNotes: 'TMT negative. Good exercise capacity post-angioplasty. Continue current medications.',
        blockchainHash: hash('RPT-003'),
    },
    {
        id: 'RPT-004',
        testOrderId: 'TEST-006',
        uploadedBy: 'PAT-00789',
        uploadDate: '2026-02-21T10:05:00',
        filePath: '/reports/lipid_pat789.pdf',
        reportType: 'Blood Report',
        keyValues: {
            'Total Cholesterol': '195 mg/dL',
            LDL: '110 mg/dL ↑',
            HDL: '42 mg/dL',
            Triglycerides: '165 mg/dL ↑',
            'VLDL': '33 mg/dL',
        },
        doctorReviewed: false,
        blockchainHash: hash('RPT-004'),
    },
]

// ══════════════════════════════
// AI DIAGNOSIS REPORTS
// ══════════════════════════════
export const demoDiagnoses: DiagnosisReport[] = [
    {
        id: 'DIAG-001',
        visitId: 'VIS-10001',
        possibleConditions: [
            { name: 'Dengue Fever', confidence: 92 },
            { name: 'Chikungunya', confidence: 35 },
            { name: 'Typhoid Fever', confidence: 18 },
        ],
        primaryDiagnosis: 'Dengue Fever (Confirmed by NS1 Antigen)',
        supportingEvidence: [
            'NS1 Antigen: POSITIVE',
            'Platelet Count: 82,000 /μL (Thrombocytopenia)',
            'Fever Duration: 3 days with retro-orbital headache',
            'Endemic area residence',
        ],
        icdCodes: ['A90 - Dengue fever [classical dengue]'],
        verificationStatus: 'Verified',
        doctorFinalDiagnosis: 'Dengue Fever with Thrombocytopenia — Grade I',
        doctorNotes: 'No hemorrhagic manifestations. Monitor platelet count every 12 hours. Hospitalize if platelets drop below 50,000.',
        verifiedDate: '2026-02-22T15:15:00',
        blockchainHash: hash('DIAG-001'),
    },
    {
        id: 'DIAG-002',
        visitId: 'VIS-10003',
        possibleConditions: [
            { name: 'Stable Angina', confidence: 45 },
            { name: 'Exercise-induced discomfort (benign)', confidence: 65 },
            { name: 'Anxiety-related symptoms', confidence: 20 },
        ],
        primaryDiagnosis: 'Stable post-angioplasty status with exercise-related mild discomfort',
        supportingEvidence: [
            'TMT: Negative for ischemia',
            'Good exercise capacity (86% target HR)',
            'LDL slightly elevated at 110 mg/dL',
            'Chest tightness only with exertion, no pain at rest',
        ],
        icdCodes: ['Z95.5 - Presence of coronary angioplasty implant'],
        verificationStatus: 'Pending',
        blockchainHash: hash('DIAG-002'),
    },
]

// ══════════════════════════════
// PRESCRIPTIONS
// ══════════════════════════════
export const demoPrescriptions: Prescription[] = [
    {
        id: 'PRESC-001',
        visitId: 'VIS-10001',
        doctorId: 'DOC-001',
        date: '2026-02-22T15:20:00',
        medicines: [
            {
                name: 'Paracetamol 500mg',
                dosage: '500mg',
                frequency: 'Every 6 hours',
                duration: '5 days',
                timing: 'After food',
                instructions: 'Take only if fever >100°F. Do NOT take Aspirin or Ibuprofen.',
            },
            {
                name: 'ORS Sachets',
                dosage: '1 sachet in 1L water',
                frequency: '3 times/day',
                duration: '7 days',
                timing: 'Any time',
                instructions: 'Maintain hydration. Minimum 3 liters fluid/day.',
            },
            {
                name: 'Pantoprazole 40mg',
                dosage: '40mg',
                frequency: 'Once daily',
                duration: '5 days',
                timing: 'Before breakfast',
                instructions: 'For nausea relief. Take 30 min before food.',
            },
        ],
        blockchainHash: hash('PRESC-001'),
    },
]

// ══════════════════════════════
// RECOVERY PLANS
// ══════════════════════════════
export const demoRecoveryPlans: RecoveryPlan[] = [
    {
        id: 'RCVY-001',
        visitId: 'VIS-10001',
        diagnosisId: 'DIAG-001',
        diet: {
            toEat: [
                'Papaya leaf juice — boosts platelet count',
                'Coconut water — natural electrolyte',
                'Light khichdi / dal rice — easy to digest',
                'Pomegranate juice — rich in iron and antioxidants',
                'Boiled vegetables — easy on stomach',
                'Goat milk — traditional remedy for platelet boost',
            ],
            toAvoid: [
                'Spicy and oily food',
                'Cold drinks and carbonated beverages',
                'Non-vegetarian food until recovery',
                'Street food or outside food',
                'Caffeine (tea/coffee) — limit to 1 cup/day',
            ],
            mealTiming: [
                'Eat every 3 hours — small, frequent meals',
                'Breakfast by 8 AM',
                'Last meal before 8 PM',
                'Drink liquids between meals, not during',
            ],
        },
        lifestyle: {
            exercise: ['Complete bed rest for 3–5 days', 'No strenuous activity for 2 weeks', 'Light walking only after fever subsides for 48 hours'],
            sleep: ['Minimum 8–9 hours of sleep', 'Nap during afternoon if feeling weak', 'Keep room well-ventilated with mosquito net'],
            restrictions: [
                'No driving until fully recovered',
                'Avoid AC — maintain moderate room temperature',
                'No gym or sports for 3 weeks',
                'Avoid crowded places to prevent secondary infections',
            ],
        },
        dosAndDonts: {
            dos: [
                'Monitor temperature every 4 hours',
                'Check for any unusual bleeding (gums, skin)',
                'Drink minimum 3L fluids daily',
                'Report to ER immediately if platelets < 50,000',
                'Use mosquito repellent to prevent spread',
                'Follow-up blood test in 48 hours',
            ],
            donts: [
                'Do NOT take Aspirin, Ibuprofen, or any NSAID',
                'Do NOT ignore sudden abdominal pain',
                'Do NOT skip medications',
                'Do NOT donate blood for 6 months',
                'Do NOT self-medicate for fever',
            ],
        },
        followUpSchedule: [
            'Feb 24 — Blood test (CBC with platelet count)',
            'Feb 26 — Doctor visit if stable, ER if worsening',
            'Mar 07 — Final follow-up and clearance',
        ],
        verificationStatus: 'Verified',
        blockchainHash: hash('RCVY-001'),
    },
]

// ══════════════════════════════════════
// TIMELINE EVENTS (PAT-00123 example)
// ══════════════════════════════════════
export const demoTimelines: Record<string, TimelineEvent[]> = {
    'PAT-00123': [
        {
            id: 'EVT-001',
            patientId: 'PAT-00123',
            eventType: 'visit_started',
            performedBy: 'DOC-001',
            timestamp: '2026-02-21T10:30:00',
            referenceId: 'VIS-10001',
            blockchainTxId: 'TX-' + hash('EVT-001').slice(2, 14),
            title: 'Visit Started',
            description: 'OPD consultation initiated. Voice recording began.',
            icon: 'Stethoscope',
        },
        {
            id: 'EVT-002',
            patientId: 'PAT-00123',
            eventType: 'recording_started',
            performedBy: 'system',
            timestamp: '2026-02-21T10:30:30',
            referenceId: 'VIS-10001',
            title: 'Voice Recording Started',
            description: 'AI-powered voice transcription initiated for consultation.',
            icon: 'Mic',
        },
        {
            id: 'EVT-003',
            patientId: 'PAT-00123',
            eventType: 'emr_created',
            performedBy: 'system',
            timestamp: '2026-02-21T10:45:00',
            referenceId: 'VIS-10001',
            blockchainTxId: 'TX-' + hash('EVT-003').slice(2, 14),
            title: 'EMR Created from Transcript',
            description: 'SOAP note generated. Symptoms: Fever, Retro-orbital headache, Myalgia. Vitals recorded.',
            icon: 'FileText',
        },
        {
            id: 'EVT-004',
            patientId: 'PAT-00123',
            eventType: 'test_ordered',
            performedBy: 'DOC-001',
            timestamp: '2026-02-21T10:46:00',
            referenceId: 'TEST-001',
            title: 'Lab Tests Ordered',
            description: 'CBC, Dengue NS1, Dengue IgM/IgG ordered at Apollo Diagnostics.',
            icon: 'TestTube',
        },
        {
            id: 'EVT-005',
            patientId: 'PAT-00123',
            eventType: 'report_uploaded',
            performedBy: 'PAT-00123',
            timestamp: '2026-02-22T14:00:00',
            referenceId: 'RPT-001',
            blockchainTxId: 'TX-' + hash('EVT-005').slice(2, 14),
            title: 'CBC Report Uploaded',
            description: 'Platelet count: 82,000 /μL (Low). Hemoglobin: 13.2 g/dL.',
            icon: 'Upload',
        },
        {
            id: 'EVT-006',
            patientId: 'PAT-00123',
            eventType: 'report_uploaded',
            performedBy: 'PAT-00123',
            timestamp: '2026-02-22T14:05:00',
            referenceId: 'RPT-002',
            blockchainTxId: 'TX-' + hash('EVT-006').slice(2, 14),
            title: 'Dengue NS1 Report Uploaded',
            description: 'NS1 Antigen: POSITIVE. Confirms acute dengue infection.',
            icon: 'Upload',
        },
        {
            id: 'EVT-007',
            patientId: 'PAT-00123',
            eventType: 'diagnosis_generated',
            performedBy: 'system',
            timestamp: '2026-02-22T15:00:00',
            referenceId: 'DIAG-001',
            blockchainTxId: 'TX-' + hash('EVT-007').slice(2, 14),
            title: 'AI Diagnosis Generated',
            description: 'Primary: Dengue Fever (92% confidence). Based on NS1+, low platelets, clinical presentation.',
            icon: 'Brain',
        },
        {
            id: 'EVT-008',
            patientId: 'PAT-00123',
            eventType: 'doctor_verified_diagnosis',
            performedBy: 'DOC-001',
            timestamp: '2026-02-22T15:15:00',
            referenceId: 'DIAG-001',
            blockchainTxId: 'TX-' + hash('EVT-008').slice(2, 14),
            title: 'Doctor Verified Diagnosis',
            description: 'Confirmed: Dengue Fever with Thrombocytopenia — Grade I. No hemorrhagic manifestations.',
            icon: 'CheckCircle',
        },
        {
            id: 'EVT-009',
            patientId: 'PAT-00123',
            eventType: 'prescription_created',
            performedBy: 'DOC-001',
            timestamp: '2026-02-22T15:20:00',
            referenceId: 'PRESC-001',
            blockchainTxId: 'TX-' + hash('EVT-009').slice(2, 14),
            title: 'Prescription Created',
            description: 'Paracetamol, ORS, Pantoprazole prescribed. NSAIDs contraindicated.',
            icon: 'Pill',
        },
        {
            id: 'EVT-010',
            patientId: 'PAT-00123',
            eventType: 'recovery_plan_generated',
            performedBy: 'system',
            timestamp: '2026-02-22T15:25:00',
            referenceId: 'RCVY-001',
            blockchainTxId: 'TX-' + hash('EVT-010').slice(2, 14),
            title: 'Recovery Plan Generated',
            description: 'AI-generated diet, lifestyle, and follow-up plan based on dengue + diabetes history.',
            icon: 'Heart',
        },
        {
            id: 'EVT-011',
            patientId: 'PAT-00123',
            eventType: 'recovery_plan_verified',
            performedBy: 'DOC-001',
            timestamp: '2026-02-22T15:30:00',
            referenceId: 'RCVY-001',
            blockchainTxId: 'TX-' + hash('EVT-011').slice(2, 14),
            title: 'Doctor Verified Recovery Plan',
            description: 'Recovery plan approved. Patient can view diet, lifestyle, and follow-up schedule.',
            icon: 'ShieldCheck',
        },
    ],
    'PAT-00456': [
        {
            id: 'EVT-020',
            patientId: 'PAT-00456',
            eventType: 'visit_started',
            performedBy: 'DOC-001',
            timestamp: '2026-02-21T11:15:00',
            referenceId: 'VIS-10002',
            title: 'Visit Started',
            description: 'OPD consultation for persistent cough and wheezing.',
            icon: 'Stethoscope',
        },
        {
            id: 'EVT-021',
            patientId: 'PAT-00456',
            eventType: 'emr_created',
            performedBy: 'system',
            timestamp: '2026-02-21T11:30:00',
            referenceId: 'VIS-10002',
            blockchainTxId: 'TX-' + hash('EVT-021').slice(2, 14),
            title: 'EMR Created',
            description: 'Acute asthma exacerbation. Budesonide added to treatment.',
            icon: 'FileText',
        },
        {
            id: 'EVT-022',
            patientId: 'PAT-00456',
            eventType: 'test_ordered',
            performedBy: 'DOC-001',
            timestamp: '2026-02-21T11:35:00',
            referenceId: 'TEST-004',
            title: 'Chest X-Ray Ordered',
            description: 'Chest X-Ray (PA View) ordered if no improvement in 5 days.',
            icon: 'TestTube',
        },
    ],
    'PAT-00789': [
        {
            id: 'EVT-030',
            patientId: 'PAT-00789',
            eventType: 'visit_started',
            performedBy: 'DOC-001',
            timestamp: '2026-02-20T14:00:00',
            referenceId: 'VIS-10003',
            title: 'Follow-up Visit Started',
            description: 'Routine cardiac follow-up post-angioplasty.',
            icon: 'Stethoscope',
        },
        {
            id: 'EVT-031',
            patientId: 'PAT-00789',
            eventType: 'test_ordered',
            performedBy: 'DOC-001',
            timestamp: '2026-02-20T14:15:00',
            referenceId: 'TEST-005',
            title: 'Tests Ordered',
            description: 'Stress ECG (TMT) and Lipid Profile ordered.',
            icon: 'TestTube',
        },
        {
            id: 'EVT-032',
            patientId: 'PAT-00789',
            eventType: 'report_uploaded',
            performedBy: 'PAT-00789',
            timestamp: '2026-02-21T10:00:00',
            referenceId: 'RPT-003',
            blockchainTxId: 'TX-' + hash('EVT-032').slice(2, 14),
            title: 'TMT Report Uploaded',
            description: 'TMT negative for ischemia. Good exercise capacity.',
            icon: 'Upload',
        },
        {
            id: 'EVT-033',
            patientId: 'PAT-00789',
            eventType: 'report_uploaded',
            performedBy: 'PAT-00789',
            timestamp: '2026-02-21T10:05:00',
            referenceId: 'RPT-004',
            blockchainTxId: 'TX-' + hash('EVT-033').slice(2, 14),
            title: 'Lipid Profile Uploaded',
            description: 'LDL: 110 mg/dL (slightly elevated). Triglycerides: 165 mg/dL.',
            icon: 'Upload',
        },
        {
            id: 'EVT-034',
            patientId: 'PAT-00789',
            eventType: 'diagnosis_generated',
            performedBy: 'system',
            timestamp: '2026-02-21T12:00:00',
            referenceId: 'DIAG-002',
            blockchainTxId: 'TX-' + hash('EVT-034').slice(2, 14),
            title: 'AI Diagnosis Generated',
            description: 'Stable post-angioplasty. Exercise-induced discomfort (65% confidence). Awaiting doctor verification.',
            icon: 'Brain',
        },
    ],
    'PAT-01001': [
        {
            id: 'EVT-040',
            patientId: 'PAT-01001',
            eventType: 'visit_started',
            performedBy: 'DOC-001',
            timestamp: '2026-02-21T14:30:00',
            referenceId: 'VIS-10004',
            title: 'Visit Started',
            description: 'OPD consultation for severe headache with visual disturbances. Recording in progress...',
            icon: 'Stethoscope',
        },
    ],
}

// ══════════════════════════════════════
// DOCTOR INFO
// ══════════════════════════════════════
export const demoDoctor = {
    id: 'DOC-001',
    name: 'Dr. Aditi Mehta',
    qualification: 'MBBS, MD (Internal Medicine)',
    specialization: 'Internal Medicine & Infectious Diseases',
    registrationNumber: 'MH-2015-45678',
    hospital: 'Apollo Hospital, Mumbai',
    department: 'Internal Medicine',
    yearsOfExperience: 11,
    email: 'dr.aditi.mehta@apollo.com',
    phone: '+91 99001 12233',
    blockchainWallet: '0x7Fc2...8aD3',
}
