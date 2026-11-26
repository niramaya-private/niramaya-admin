export interface Tokens { access_token: string; refresh_token: string; user: { id: string; name: string | null; role: string; identifier: string } }
export interface Profile { registration_no: string | null; specialty: string | null; department_id: string | null; department: string | null; languages: string[]; phone: string | null }
export interface Staff { id: string; identifier: string; name: string | null; role: "doctor" | "frontdesk" | "admin"; disabled: boolean; preferred_language: string; created_at: string; mfa_enrolled: boolean; profile: Profile; upcoming_appointments?: number | null }
export interface Dept { id: string; name: string; active: boolean; staff: number }
export interface ApprovalRow { id: string; action: string; summary: string; status: "pending" | "approved" | "rejected" | "expired"; requested_by: string | null; requested_by_id: string; decided_by: string | null; note: string | null; created_at: string; decided_at: string | null; expires_at: string; detail: { finding_key: string | null; rule_id: string | null; reason: string | null } | null }
export interface Dash { staff: Record<string, number>; patients: number; appointments_today: Record<string, number>; consults_today: number; devices: { active: number; online: number }; pending_approvals: number; break_glass_unreviewed: number; access_denials_24h: number; errors_24h?: number; open_privacy_requests?: number; active_consents: number }
export interface Device { id: string; name: string; status: string; doctor_name: string | null; last_seen_at: string | null; created_at: string }
export interface AuditRow { id: number; ts: string; action: string; outcome: string; actor_role: string | null; resource_type: string | null; resource_id: string | null; request_id: string | null; details: Record<string, unknown> | null; sealed: boolean; actor_user_id: string | null; row_hash: string | null; prev_hash: string | null }
export interface BG { id: string; doctor: string | null; patient_ref: string; reason: string; created_at: string; expires_at: string; active: boolean; reviewed_by: string | null; review_outcome: string | null; review_note: string | null; reviewed_at: string | null }
export interface PatientRow { id: string; initials: string; contact: string; joined: string; active_consents: number; disabled: boolean }
export interface Consent { id: string; patient_ref: string; grantee: string | null; scopes: string[]; source: string; created_at: string; expires_at: string; revoked_at: string | null; active: boolean }
export interface Window { weekday: number; start_time: string; end_time: string; slot_minutes: number }
export interface Leave { id: string; starts_on: string; ends_on: string; reason: string | null }
export interface SafetyRules {
  ruleset: { engine: string; reviewed: boolean; owner: string; note: string };
  procedures: { id: string; name: string; category: string; uses: string[]; hold: string[]; conditions: string[]; labs: string[]; laterality: boolean; bleeding: string; rule_ids: string[] }[];
  rules: { id: string; kind: string; severity: string; text: string; applies_to: string[]; review_status: string; owner: string; source: string; reviewed_by: string | null; reviewed_at: string | null }[];
  labels: { agents: Record<string, string>; hold: Record<string, string>; conditions: Record<string, string>; labs: Record<string, string> };
}
