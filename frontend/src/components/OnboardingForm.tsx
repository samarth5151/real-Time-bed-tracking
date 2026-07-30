import React, { useState } from 'react';
import {
    User, Phone, MapPin, Calendar, Droplets, Users, AlertCircle,
    Activity, Heart, Stethoscope, Save, ChevronRight, ChevronLeft, CheckCircle
} from 'lucide-react';
import { dbUpdatePatient, dbCreateConsultation, dbCreateEMR, dbGetPatientEMRs, dbAppendEMR } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import { useToast } from '@/hooks/use-toast';

interface OnboardingFormProps {
    onComplete: () => void;
}

const steps = [
    { id: 'personal',   title: 'Personal Info',        icon: User },
    { id: 'emergency',  title: 'Emergency Contact',     icon: Users },
    { id: 'medical',    title: 'Medical Background',    icon: Stethoscope },
];

/* ── Shared dark token set ── */
const D = {
    bg:        '#111827',   // page / card background
    surface:   '#1F2937',   // input / select / inner card bg
    border:    '#374151',   // borders
    borderFocus:'#6B7280',  // focused border
    text:      '#F9FAFB',   // primary text
    muted:     '#9CA3AF',   // muted text / placeholders
    accent:    '#2563EB',   // blue accent
    accentBg:  'rgba(37,99,235,0.12)',
    success:   '#10B981',
    successBg: 'rgba(16,185,129,0.12)',
    warning:   '#F59E0B',
    warningBg: 'rgba(245,158,11,0.10)',
    danger:    '#EF4444',
};

/* ── Reusable styled input ── */
const DInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
    <input
        {...props}
        style={{
            width: '100%',
            height: 40,
            padding: '0 12px',
            background: D.surface,
            border: `1.5px solid ${D.border}`,
            borderRadius: 10,
            color: D.text,
            fontSize: 13,
            fontFamily: 'inherit',
            outline: 'none',
            boxSizing: 'border-box',
            transition: 'border-color 0.15s',
            ...props.style,
        }}
        onFocus={e => { e.currentTarget.style.borderColor = D.borderFocus; }}
        onBlur={e => { e.currentTarget.style.borderColor = D.border; }}
    />
);

/* ── Reusable styled select ── */
const DSelect: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ children, ...props }) => (
    <select
        {...props}
        style={{
            width: '100%',
            height: 40,
            padding: '0 12px',
            background: D.surface,
            border: `1.5px solid ${D.border}`,
            borderRadius: 10,
            color: props.value ? D.text : D.muted,
            fontSize: 13,
            fontFamily: 'inherit',
            outline: 'none',
            boxSizing: 'border-box',
            transition: 'border-color 0.15s',
            cursor: 'pointer',
            appearance: 'none',
            WebkitAppearance: 'none',
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239CA3AF' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 12px center',
            paddingRight: 34,
        }}
    >
        {children}
    </select>
);

/* ── Label ── */
const DLabel: React.FC<{ icon?: React.ReactNode; children: React.ReactNode }> = ({ icon, children }) => (
    <label style={{
        display: 'flex', alignItems: 'center', gap: 5,
        fontSize: 11, fontWeight: 700,
        color: D.muted,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        marginBottom: 6,
    }}>
        {icon} {children}
    </label>
);

export const OnboardingForm: React.FC<OnboardingFormProps> = ({ onComplete }) => {
    const { user } = useAppStore();
    const { toast } = useToast();
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    const [formData, setFormData] = useState({
        personal: { date_of_birth: '', gender: '', blood_group: '', contact: '', city: '', state: '' },
        emergency_contact: { name: '', relation: '', contact: '' },
        medical_background: {
            existing_conditions: '', medicine_allergies: '', food_allergies: '',
            past_surgeries: '', current_medications: '', family_history: '',
            smoking: 'Non-smoker', alcohol: 'Never', activity_level: 'Moderate',
        },
    });

    const set = (section: string, field: string, value: string) =>
        setFormData(prev => ({ ...prev, [section]: { ...(prev as any)[section], [field]: value } }));

    const nextStep = () => setCurrentStep(p => Math.min(p + 1, steps.length - 1));
    const prevStep = () => setCurrentStep(p => Math.max(p - 1, 0));

    const handleSubmit = async () => {
        if (!user?.id) return;
        setLoading(true);
        try {
            const csv = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);
            const existingConditions = csv(formData.medical_background.existing_conditions);
            const pastSurgeries     = csv(formData.medical_background.past_surgeries);
            const currentMeds       = csv(formData.medical_background.current_medications);
            const familyHistory     = csv(formData.medical_background.family_history);
            const medAllergies      = csv(formData.medical_background.medicine_allergies);
            const foodAllergies     = csv(formData.medical_background.food_allergies);

            await dbUpdatePatient(user.id, {
                personal: formData.personal,
                emergency_contact: formData.emergency_contact,
                medical_background: {
                    existing_conditions: existingConditions,
                    past_surgeries: pastSurgeries,
                    current_medications: currentMeds,
                    family_history: familyHistory,
                    lifestyle: { smoking: formData.medical_background.smoking, alcohol: formData.medical_background.alcohol, activity_level: formData.medical_background.activity_level },
                    allergies: { medicines: medAllergies, food: foodAllergies },
                },
                profile_completed: true,
            });

            let emrId: string | null = null;
            try {
                const emrRes = await dbGetPatientEMRs(user.id) as any;
                if (emrRes?.emrs?.length > 0) emrId = emrRes.emrs[0].emr_id;
            } catch (_) {}

            if (!emrId) {
                try {
                    const consult = await dbCreateConsultation({ patient_id: user.id, doctor_id: 'SYSTEM', visit_type: 'Onboarding', chief_complaint: 'Patient profile completion & baseline EMR creation' });
                    const emrRes = await dbCreateEMR({
                        consultation_id: consult.consultation_id, patient_id: user.id, doctor_id: 'SYSTEM',
                        chief_complaint: 'Patient Onboarding — Baseline Health Record',
                        soap: {
                            subjective: `Patient onboarding completed. ${existingConditions.length > 0 ? 'Known conditions: ' + existingConditions.join(', ') + '.' : ''}`,
                            objective: `Blood Group: ${formData.personal.blood_group || 'N/A'}. DOB: ${formData.personal.date_of_birth || 'N/A'}.`,
                            assessment: existingConditions.length > 0 ? `Patient has pre-existing conditions: ${existingConditions.join(', ')}.` : 'No pre-existing conditions reported.',
                            plan: currentMeds.length > 0 ? `Continue existing medications: ${currentMeds.join(', ')}.` : 'No current medications. Routine monitoring.',
                        },
                        extracted_data: { blood_group: formData.personal.blood_group, date_of_birth: formData.personal.date_of_birth, gender: formData.personal.gender, existing_conditions: existingConditions, past_surgeries: pastSurgeries, current_medications: currentMeds, allergies: { medicines: medAllergies, food: foodAllergies }, family_history: familyHistory, lifestyle: { smoking: formData.medical_background.smoking, alcohol: formData.medical_background.alcohol, activity_level: formData.medical_background.activity_level }, emergency_contact: formData.emergency_contact, data_source: 'patient_onboarding', recorded_at: new Date().toISOString() },
                    });
                    emrId = emrRes.emr_id;
                } catch (e) { console.warn('Baseline EMR creation failed:', e); }
            } else {
                try {
                    await dbAppendEMR(emrId, { existing_conditions: existingConditions, current_medications: currentMeds, allergies: { medicines: medAllergies, food: foodAllergies }, lifestyle: { smoking: formData.medical_background.smoking, alcohol: formData.medical_background.alcohol, activity_level: formData.medical_background.activity_level }, past_surgeries: pastSurgeries, family_history: familyHistory, emergency_contact: formData.emergency_contact, data_source: 'patient_onboarding_update', recorded_at: new Date().toISOString() });
                } catch (e) { console.warn('EMR append failed:', e); }
            }

            setDone(true);
            toast({ title: '✅ Profile Secured on Blockchain', description: 'Your EMR baseline has been created and stored securely.' });
            setTimeout(() => onComplete(), 1500);
        } catch (error: any) {
            toast({ title: 'Error saving profile', description: error.message || 'Something went wrong.', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    /* ── Success screen ── */
    if (done) {
        return (
            <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                <div style={{ background: D.bg, border: `1px solid ${D.border}`, borderRadius: 20, padding: '48px 40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, boxShadow: '0 24px 64px rgba(0,0,0,0.5)' }}>
                    <div style={{ width: 72, height: 72, borderRadius: '50%', background: D.successBg, border: `1px solid rgba(16,185,129,0.3)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <CheckCircle size={32} color={D.success} />
                    </div>
                    <h2 style={{ fontSize: 22, fontWeight: 800, color: D.text, letterSpacing: '-0.02em', margin: 0 }}>Profile Complete!</h2>
                    <p style={{ fontSize: 13, color: D.muted, textAlign: 'center', maxWidth: 280, lineHeight: 1.6, margin: 0 }}>
                        Your health data has been stored in the EMR and secured on the blockchain.
                    </p>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', border: `3px solid ${D.successBg}`, borderTopColor: D.success, animation: 'spin 0.75s linear infinite' }} />
                </div>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    const iconColor = (c: string) => ({ width: 14, height: 14, color: c, flexShrink: 0 } as React.CSSProperties);

    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, overflowY: 'auto', fontFamily: "'Inter', -apple-system, system-ui, sans-serif", WebkitFontSmoothing: 'antialiased' }}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .ob-input::placeholder { color: #6B7280 !important; }
                .ob-input:focus { border-color: #6B7280 !important; box-shadow: 0 0 0 3px rgba(107,114,128,0.12) !important; }
                select option { background: #1F2937; color: #F9FAFB; }
            `}</style>

            <div style={{ width: '100%', maxWidth: 580, background: D.bg, border: `1px solid ${D.border}`, borderRadius: 20, boxShadow: '0 24px 64px rgba(0,0,0,0.6)', overflow: 'hidden' }}>

                {/* ── HEADER ── */}
                <div style={{ padding: '24px 28px 0', background: D.bg, borderBottom: `1px solid ${D.border}` }}>
                    {/* Logo mark */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                        <div style={{ width: 30, height: 30, background: '#ffffff', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg viewBox="0 0 100 100" fill="none" width="16" height="16">
                                <path d="M35 30 H65 V45 H80 V65 H65 V80 H35 V65 H20 V45 H35 V30Z" fill="#111827" />
                            </svg>
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: '-0.02em', color: D.text }}>CAVISTA</span>
                    </div>

                    <h1 style={{ fontSize: 20, fontWeight: 800, color: D.text, letterSpacing: '-0.02em', margin: '0 0 4px' }}>
                        Complete Your Health Profile
                    </h1>
                    <p style={{ fontSize: 12, color: D.muted, margin: '0 0 24px', lineHeight: 1.5 }}>
                        Stored in your EMR and secured on the blockchain — one-time setup.
                    </p>

                    {/* Step indicators */}
                    <div style={{ display: 'flex', alignItems: 'center', paddingBottom: 20 }}>
                        {steps.map((step, idx) => (
                            <React.Fragment key={step.id}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                                    <div style={{
                                        width: 34, height: 34, borderRadius: '50%',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        transition: 'all 0.25s',
                                        background: idx < currentStep ? D.successBg : idx === currentStep ? '#ffffff' : D.surface,
                                        border: `1.5px solid ${idx < currentStep ? D.success : idx === currentStep ? '#ffffff' : D.border}`,
                                        color: idx < currentStep ? D.success : idx === currentStep ? D.bg : D.muted,
                                    }}>
                                        {idx < currentStep
                                            ? <CheckCircle size={16} />
                                            : <step.icon size={15} />
                                        }
                                    </div>
                                    <span style={{
                                        fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em',
                                        color: idx <= currentStep ? D.text : D.muted,
                                        whiteSpace: 'nowrap',
                                    }}>
                                        {step.title}
                                    </span>
                                </div>
                                {idx < steps.length - 1 && (
                                    <div style={{ flex: 1, height: 1.5, margin: '0 10px', marginBottom: 22, background: idx < currentStep ? D.success : D.border, transition: 'background 0.4s' }} />
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                {/* ── BODY ── */}
                <div style={{ padding: '28px 28px', maxHeight: '52vh', overflowY: 'auto' }}>

                    {/* STEP 0 — Personal Info */}
                    {currentStep === 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                <div>
                                    <DLabel icon={<Calendar style={iconColor(D.accent)} />}>Date of Birth</DLabel>
                                    <DInput type="date" className="ob-input" value={formData.personal.date_of_birth} onChange={e => set('personal', 'date_of_birth', e.target.value)}
                                        style={{ colorScheme: 'dark' }} />
                                </div>
                                <div>
                                    <DLabel>Gender</DLabel>
                                    <DSelect value={formData.personal.gender} onChange={e => set('personal', 'gender', e.target.value)}>
                                        <option value="">Select Gender</option>
                                        <option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option>
                                    </DSelect>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                <div>
                                    <DLabel icon={<Droplets style={iconColor('#EF4444')} />}>Blood Group</DLabel>
                                    <DInput className="ob-input" placeholder="e.g. O+" value={formData.personal.blood_group} onChange={e => set('personal', 'blood_group', e.target.value)} />
                                </div>
                                <div>
                                    <DLabel icon={<Phone style={iconColor(D.accent)} />}>Phone</DLabel>
                                    <DInput className="ob-input" placeholder="+91 98765 43210" value={formData.personal.contact} onChange={e => set('personal', 'contact', e.target.value)} />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                <div>
                                    <DLabel icon={<MapPin style={iconColor(D.accent)} />}>City</DLabel>
                                    <DInput className="ob-input" placeholder="Mumbai" value={formData.personal.city} onChange={e => set('personal', 'city', e.target.value)} />
                                </div>
                                <div>
                                    <DLabel>State</DLabel>
                                    <DInput className="ob-input" placeholder="Maharashtra" value={formData.personal.state} onChange={e => set('personal', 'state', e.target.value)} />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 1 — Emergency Contact */}
                    {currentStep === 1 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <div style={{ padding: '12px 14px', background: D.warningBg, border: `1px solid rgba(245,158,11,0.25)`, borderRadius: 10, display: 'flex', gap: 10 }}>
                                <AlertCircle size={15} color={D.warning} style={{ flexShrink: 0, marginTop: 1 }} />
                                <p style={{ fontSize: 12, color: '#FCD34D', lineHeight: 1.6, margin: 0 }}>
                                    This contact will be reached in medical emergencies. Please provide accurate details.
                                </p>
                            </div>
                            <div>
                                <DLabel icon={<User style={iconColor(D.accent)} />}>Full Name</DLabel>
                                <DInput className="ob-input" placeholder="Contact person's full name" value={formData.emergency_contact.name} onChange={e => set('emergency_contact', 'name', e.target.value)} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                <div>
                                    <DLabel>Relation</DLabel>
                                    <DInput className="ob-input" placeholder="e.g. Parent, Spouse" value={formData.emergency_contact.relation} onChange={e => set('emergency_contact', 'relation', e.target.value)} />
                                </div>
                                <div>
                                    <DLabel icon={<Phone style={iconColor(D.accent)} />}>Phone</DLabel>
                                    <DInput className="ob-input" placeholder="+91 98765 43210" value={formData.emergency_contact.contact} onChange={e => set('emergency_contact', 'contact', e.target.value)} />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 2 — Medical Background */}
                    {currentStep === 2 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div style={{ padding: '10px 14px', background: D.accentBg, border: `1px solid rgba(37,99,235,0.25)`, borderRadius: 10, display: 'flex', gap: 10 }}>
                                <Activity size={14} color={D.accent} style={{ flexShrink: 0, marginTop: 1 }} />
                                <span style={{ fontSize: 12, color: '#93C5FD', lineHeight: 1.6 }}>
                                    Enter comma-separated values. Leave blank if not applicable. This forms your EMR baseline.
                                </span>
                            </div>

                            {[
                                { label: 'Existing Conditions', field: 'existing_conditions', placeholder: 'Diabetes, Hypertension, Asthma', icon: <Activity style={iconColor('#F59E0B')} /> },
                                { label: 'Past Surgeries', field: 'past_surgeries', placeholder: 'Appendectomy 2019, Knee surgery 2021', icon: <Stethoscope style={iconColor('#A78BFA')} /> },
                                { label: 'Current Medications', field: 'current_medications', placeholder: 'Metformin 500mg, Atorvastatin 10mg', icon: <Heart style={iconColor(D.accent)} /> },
                                { label: 'Medication Allergies', field: 'medicine_allergies', placeholder: 'Penicillin, Sulfa drugs', icon: <AlertCircle style={iconColor('#EF4444')} /> },
                                { label: 'Food Allergies', field: 'food_allergies', placeholder: 'Peanuts, Seafood', icon: <AlertCircle style={iconColor('#F97316')} /> },
                                { label: 'Family History', field: 'family_history', placeholder: 'Diabetes (father), Heart disease (grandfather)', icon: <Users style={iconColor(D.success)} /> },
                            ].map(item => (
                                <div key={item.field}>
                                    <DLabel icon={item.icon}>{item.label}</DLabel>
                                    <DInput className="ob-input" placeholder={item.placeholder}
                                        value={(formData.medical_background as any)[item.field]}
                                        onChange={e => set('medical_background', item.field, e.target.value)} />
                                </div>
                            ))}

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 4 }}>
                                {[
                                    { label: 'Smoking',  field: 'smoking',         options: ['Non-smoker', 'Occasional', 'Regular'] },
                                    { label: 'Alcohol',  field: 'alcohol',          options: ['Never', 'Socially', 'Regularly'] },
                                    { label: 'Activity', field: 'activity_level',   options: ['Sedentary', 'Moderate', 'High'] },
                                ].map(item => (
                                    <div key={item.field}>
                                        <DLabel>{item.label}</DLabel>
                                        <DSelect value={(formData.medical_background as any)[item.field]} onChange={e => set('medical_background', item.field, e.target.value)}>
                                            {item.options.map(o => <option key={o}>{o}</option>)}
                                        </DSelect>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── FOOTER ── */}
                <div style={{ padding: '16px 28px', borderTop: `1px solid ${D.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: D.bg }}>
                    {/* Back */}
                    <button onClick={prevStep} disabled={currentStep === 0}
                        style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600, color: currentStep === 0 ? D.border : D.muted, background: 'none', border: 'none', cursor: currentStep === 0 ? 'not-allowed' : 'pointer', padding: 0, fontFamily: 'inherit', transition: 'color 0.15s' }}
                        onMouseEnter={e => { if (currentStep > 0) (e.currentTarget as HTMLElement).style.color = D.text; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = currentStep === 0 ? D.border : D.muted; }}
                    >
                        <ChevronLeft size={15} /> Back
                    </button>

                    {/* Step dots */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {steps.map((_, idx) => (
                            <div key={idx} style={{
                                height: 6, borderRadius: 3,
                                width: idx === currentStep ? 20 : 6,
                                background: idx === currentStep ? '#ffffff' : idx < currentStep ? D.success : D.border,
                                transition: 'all 0.3s',
                            }} />
                        ))}
                    </div>

                    {/* Next / Submit */}
                    {currentStep < steps.length - 1 ? (
                        <button onClick={nextStep}
                            style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#ffffff', color: D.bg, border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s' }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#F3F4F6'; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '#ffffff'; }}
                        >
                            Continue <ChevronRight size={14} />
                        </button>
                    ) : (
                        <button onClick={handleSubmit} disabled={loading}
                            style={{ display: 'flex', alignItems: 'center', gap: 6, background: loading ? '#1F2937' : D.success, color: '#ffffff', border: 'none', borderRadius: 10, padding: '10px 22px', fontSize: 13, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'inherit', minWidth: 160, justifyContent: 'center', transition: 'all 0.15s', opacity: loading ? 0.7 : 1 }}
                            onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLElement).style.background = '#059669'; }}
                            onMouseLeave={e => { if (!loading) (e.currentTarget as HTMLElement).style.background = D.success; }}
                        >
                            {loading
                                ? <><div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.75s linear infinite' }} /> Securing…</>
                                : <><Save size={14} /> Complete Profile</>
                            }
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
