import { ReactNode } from "react";
import type Lucide from "lucide-react";
import { SoftConstraintScheduleConfig } from "@/config";

export interface ApiResponse<T> {
  status: number;
  message: string;
  data: T;
}

export interface RecentAdminAppointment {
  id: number;
  createdAt: string;
}

export interface AdminDashboard {
  patients: number;
  doctors: number;
  appointmentsToday: number;
  users: number;
  recentAppointments: RecentAdminAppointment[];
}

export enum Gender {
  Male = "M",
  Female = "F",
  Other = "O",
}

export const RolesList = [
  "admin",
  "guest",
  "doctor",
  "patient",
  "hod",
  "sys"
] as const;

export type Roles = (typeof RolesList)[number];

export const EmployeeEditableRolesList = [
  "doctor",
  "hod",
  "admin",
  "sys",
] as const;

export type EmployeeEditableRole = (typeof EmployeeEditableRolesList)[number];

export interface Patient {
  patientId: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  dateOfBirth: string;
  gender: Gender;
  nationality: string;
  address: string;
  placeOfResidence: string;
  avatarUrl: string;
}

export interface Doctor {
  doctorId: string;
  specialization: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  phoneNumber: string;
  email: string;
  hireDate: string;
  certificateNumber: string;
}

export interface Employee {
  employeeId: string;
  doctorId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  phoneNumber: string;
  email: string;
  hireDate: string;
  experienceYears: number;
  certificateNumber: string;
  specialization: string;
  departmentId: number;
  departmentName: string;
  avatarUrl: string;
  roleId: Roles;
}

export interface AuthUser {
  userAccountId: string;
  citizenID: string;
  avatarUrl: string;
  is_Active: boolean;
  patient: Patient | null;
  employee: Employee | null;
  accessToken: string;
  refreshToken: string;
}

export type AuthUserWithoutTokens = Omit<
  AuthUser,
  "accessToken" | "refreshToken"
>;

export interface LoginResponse {
  status: number;
  message: string;
  data: AuthUser;
}

export interface RegisterResponse {
  status: number;
  message: string;
  data: Patient;
}

export interface LogoutResponse {
  status: number;
  message: string;
}

export interface AuthErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}

export type forgotPasswordStep = "send" | "verify" | "reset";

export interface ResetPasswordState {
  step: forgotPasswordStep;
  email: string;
  otp: string;
  maxRetries: number;
}

export interface OtpDto {
  email: string;
  otp: string;
}

export type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  showCloseButton?: boolean;
};

export type IconNames = keyof typeof Lucide.icons;

export interface BookingSteps {
  id: string;
  label: string;
}

export type Priority = "department" | "doctor" | "date";

export type BookingDoctor = Pick<Doctor, "doctorId" | "specialization"> & {
  fullName: string;
};

export interface BaseBookingInfo {
  patient: Patient;
  specialty: string;
  doctor: BookingDoctor;
  date: string;
  timeSlot: string;
  roomName: string;
  price: number;
}

export interface BookingRecord {
  patient: Patient;
  departmentId: number;
  departmentName: string;
  doctor: BookingDoctor;
  date: string;
  slotTime: string;
  slotTimeId: number;
  roomName: string;
  price: number;
}

export interface BookingData {
  step: number;
  patient: Patient | null;
  priority: Priority | null;
  departmentId: number | null;
  departmentName: string;
  doctor: BookingDoctor | null;
  date: string;
  slotTimeId: number | null;
  slotTime: string;
  roomName: string;
  records: BookingRecord[];
  price: number;
  insurance: string;
}

export interface PriorityOption {
  id: Priority;
  label: string;
  description: string;
  iconName: IconNames;
}

export interface Department {
  departmentId: number;
  departmentName: string;
  departmentLocation: string;
  departmentDescription: string;
}

export type DepartmentInfo = Pick<
  Department,
  "departmentId" | "departmentName" | "departmentDescription"
>;

export type ScheduleStatus = "Opened" | "Closed" | "Full";

export interface Slot {
  slotId: number;
  slotStatus: ScheduleStatus;
  slotStartTime: string;
  slotEndTime: string;
}

export interface Schedule {
  scheduleId: number;
  startTime: string;
  endTime: string;
  scheduleStatus: ScheduleStatus;
  doctorId: string;
  departmentId: number;
  departmentName: string;
  departmentDescription: string;
  roomName: string;
  fullName: string;
  specialization: string;
  slots: Slot[];
}

export interface ScheduleData {
  date: string;
  departmentId: number | null;
  departmentName: string;
  departmentDescription: string;
  priceOfService: number;
  doctorId: number | null;
  schedules: Schedule[];
}

export interface CalendarDay {
  day: string;
  dateString: string;
  isDisabled: boolean;
}

export interface DateTime {
  time: string;
  date: string;
}

export interface DateFields {
  day: string;
  month: string;
  year: string;
}

export type DateFormatType =
  | "FullDate"
  | "DayMonth"
  | "DayMonthYear"
  | "Time"
  | "WeekdayShort";

export type ModalType = "view" | "update" | null;

export interface UserListState {
  isDropdownOpen: boolean;
  selectedRole: Exclude<Roles, "admin" | "guest">;
  searchTerm: string;
  selectedUser: AuthUserWithoutTokens | null;
  activeModal: ModalType;
  refreshKey: number;
}

export interface Room {
  id: number;
  name: string;
  capacity: number;
}

export interface SelectOption {
  value: string;
  label: string;
}

export const WORK_SHIFTS: readonly SelectOption[] = [
  { value: "0", label: "Ca sáng (7h - 12h)" },
  { value: "1", label: "Ca chiều (13h - 17h)" },
] as const;

export type AppointmentInfo = Pick<
  BookingRecord,
  "departmentId" | "slotTimeId"
> & {
  appointmentDate: string;
  doctorId: string;
};

export interface AppointmentDto {
  patientId: string;
  appointmentSlots: AppointmentInfo[];
}

export interface ApiError {
  status: number;
  message: string;
}

export interface RevenueByDepartment {
  id: number;
  name: string;
  revenue: number;
  totalAppointments: number;
  revenueGrowthPercentage: number | null;
}

export interface RevenueTransaction {
  patientName: string;
  serviceName: string;
  amount: number;
  transactionDate: string;
  status: "paid" | "unpaid" | "pending" | "failed";
}

export interface ChartLineData {
  label: string;
  revenue: number;
}

export interface ChartDataCategory {
  appointments: number;
  services: number;
}
export interface Appointment {
  appointmentId: number;
  billingId: number;
  departmentName: string;
  roomName: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  appointmentDate: string;
  appointmentStartTime: string;
  appointmentEndTime: string;
  priceOfService: number;
  appointmentStatus: string;
  doctorName: string;
}

export interface AppointmentDetail {
  appointmentId: number;
  billingId: number;
  departmentName: string;
  roomName: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  appointmentDate: string;
  appointmentStartTime: string;
  appointmentEndTime: string;
  priceOfService: number;
  appointmentStatus: string;
  doctorName: string;
}

export interface ApiResponseWithPaging<T> extends ApiResponse<T> {
  size: number;
  page: number;
  totalPages: number;
}

export interface Billing {
  id: number;
  discountAmount: number;
  paymentAmount: number;
  paymentMethod: string;
  billingStatus: string;
}

export interface BillingDetail extends Billing {
  createdAt: string;
  serviceName: string;
}

export type DoctorScheduleStatus =
  | "Canceled"
  | "Completed"
  | "Scheduled"
  | "Opened";

export type DoctorSchedule = Omit<
  Schedule,
  "specialization" | "slots" | "scheduleStatus"
> & {
  name: string;
  description: string;
  scheduleStatus: DoctorScheduleStatus;
};

export interface MedicalVisitFormData {
  appointmentId: number;
  symptoms: string;
  physicalExamination: string;
  diagnosis: string;
  treatment: string;
  note: string;
  imageResult?: string;
}

export interface MedicalVisitResult extends MedicalVisitFormData {
  id: number;
}

export interface PrescriptionDetail {
  medicationName: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  quantity: string;
}

export interface PrescriptionFormData {
  medicalVisitId: number;
  instructions: string;
  note: string;
  prescriptionDetails: PrescriptionDetail[];
}

export interface PrescriptionResult extends PrescriptionFormData {
  id: number;
}

export interface BackupInfo {
  id: number;
  backupType: "FULL" | "DIFF" | "LOG";
  actionBy: "manual" | "auto";
  backupDate: string;
  fileName: string;
  status: "SUCCESS" | "FAILED";
  createdDate: string;
}

export interface BackupFileMetadata {
  databaseName: string;
  backupType: number; // 1=FULL, 5=DIFF, 2=LOG
  backupTypeText: "FULL" | "DIFF" | "LOG" | "UNKNOWN";
  fileName: string;
  firstLSN: number;
  lastLSN: number;
  databaseBackupLSN: number;
  differentialBaseLSN: number | null;
  checkpointLSN: number;
  backupStartDate: string;
  backupFinishDate: string;
  backupSize: number;
  isCompressed: boolean;
  position: number;
  isCopyOnly: boolean;
  recoveryModel: string;
  softwareVersionMajor: string;
  orderInChain: number;
  validationErrors: string[];
  isValid: boolean;
}

export interface BackupChainValidation {
  isValid: boolean;
  hasFullBackup: boolean;
  fullBackupFileName: string | null;
  hasDifferentialBackup: boolean;
  differentialBackupFileName: string | null;
  differentialMatchesBase: boolean;
  logBackupCount: number;
  logChainContinuous: boolean;
  errors: string[];
  warnings: string[];
  recommendedRestoreOrder: string[];
}

export interface InspectBackupRequest {
  backupPath: string;
  fileNames: string[];
}

export interface InspectBackupResponse {
  metadata: BackupFileMetadata[];
  validation: BackupChainValidation;
}

export interface RestoreDatabaseRequest {
  databaseName: string;
  backupPath: string;
  backupFiles: string[];
  stopAt: string | null;
  withRecovery: boolean;
  forceReplace: boolean;
}

export interface RestoreStep {
  stepNumber: number;
  backupType: string;
  fileName: string;
  startTime: string;
  endTime: string;
  status: "SUCCESS" | "FAILED";
  message: string;
}

export interface RestoreDatabaseResponse {
  databaseName: string;
  startTime: string;
  endTime: string;
  durationInSeconds: number;
  steps: RestoreStep[];
  status: "SUCCESS" | "FAILED" | "PARTIAL";
  message: string;
}

export type DoctorRequest = {
  id: string;
  name: string;
  experiences: number;
  department_id: string;
  specialization: string;
  days_off: string[];
  preferred_extra_days: string[];	
  has_valid_license: true,
  is_intern: false
}

export type CreateScheduleRequest = SoftConstraintScheduleConfig & {
  rooms_per_shift: number;
  doctors: DoctorRequest[];
}

export interface SoftConstraint {
  title: string;
  description: string;
  inputType: "text" | "select" | "multiselect" | "date" | "time" | "number";
  options?: string[]; // Chỉ cần nếu inputType là select hoặc multiselect
}

export type LeaveRequestType = "annual" | "personal" | "other";

export interface ApproveLeaveItemData {
  requestId: string;
  doctorName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  leaveType: LeaveRequestType;
  leaveTypeLabel?: string;
}

export type PreviewShiftCode = "morning" | "afternoon";

export interface PreviewShiftAssignment {
  date: string;
  shift: string;
  room?: string;
  doctor_ids: string[];
}

export interface PreviewSelectedSchedule {
  start_date: string;
  num_days: number;
  doctors_per_rooom: number;
  rooms_per_shift: number;
  shifts_per_day: number;
  assignments: PreviewShiftAssignment[];
}

export interface PreviewScheduleResult {
  request_id?: string;
  selected_option_id: string;
  selected: PreviewSelectedSchedule;
  pareto_options?: ParetoScheduleOption[];
}

export interface PreviewScheduleErrorResult {
  status: number;
  message: string;
  data: null;
}

// ---- NSGA-II schedule result DTOs (mirror NSGA_II_OT server schemas) ----

export interface DoctorWorkloadBalance {
  doctor_id: string;
  doctor_name: string;
  assigned_shift_count: number;
  weekly_shift_count: number;
  monthly_shift_count: number;
  yearly_estimated_shift_count: number;
  holiday_shift_count: number;
  day_off_count: number;
}

export interface ParetoScheduleOption {
  option_id: string;
  assignments: PreviewShiftAssignment[];
  doctor_workload_balances: DoctorWorkloadBalance[];
}

export interface DoctorComplianceStats {
  total_doctors: number;
  meet_weekly_hours: number;
  meet_consecutive_days: number;
  meet_preferred_days_ratio: number;
}

export interface SoftConstraintBreakdown {
  consecutive_days_violators: number;
  weekly_hours_violators: number;
  preferred_days_not_met: number;
  weekend_off_insufficient: number;
  zero_shift_doctors: number;
  target_deviation_doctors: number;
  max_consecutive_days: number;
  max_weekly_hours: number;
  max_shift_deviation: number;
  preferred_days_fulfilled_ratio: number;
  total_shift_slots: number;
  shift_slots_formula: string;
  avg_shifts_per_doctor: number;
}

export interface ScheduleQualityMetrics {
  hard_violation_score: number;
  soft_violation_score: number;
  fairness_std: number;
  shift_fairness_std: number;
  day_off_fairness_std: number;
  day_off_fairness_jain: number;
  weekly_fairness_jain: number;
  monthly_fairness_jain: number;
  yearly_fairness_jain: number;
  holiday_fairness_jain: number;
  f3_workload_std: number;
  f4_fairness: number;
  gini_workload: number;
  jfi_overall: number;
  soft_breakdown: SoftConstraintBreakdown;
  compliance: DoctorComplianceStats;
  weekly_underwork_doctors: string[];
}

export interface AlgorithmRunMetrics {
  elapsed_seconds: number;
  n_generations: number;
  population_size: number;
  pareto_front_size: number;
  best_hard_objective: number;
  best_soft_objective: number;
  best_workload_std_objective: number;
  best_fairness_objective: number;
  convergence_hard_ratio: number | null;
  convergence_soft_ratio: number | null;
  convergence_workload_ratio: number | null;
  convergence_fairness_ratio: number | null;
}

export interface ParetoMetricsOption {
  option_id: string;
  metrics: ScheduleQualityMetrics;
}

export interface ScheduleJobMetricsResult {
  request_id: string;
  algorithm_run_metrics: AlgorithmRunMetrics | null;
  pareto_options: ParetoMetricsOption[];
}

// ---- Schedule request history DTOs (lịch sử xếp lịch tự động) ----

export interface ScheduleRequestHistoryItem {
  id: number;
  department_id: number;
  department_name: string;
  requested_by: string;
  requested_by_name: string;
  status: string;
  start_date: string;
  num_days: number;
  progress_percent: number;
  serverless_request_id: string | null;
  error_message: string | null;
  created_at: string;
}

export interface ScheduleRequestHistoryResponse {
  items: ScheduleRequestHistoryItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface ScheduleRequestHistoryParams {
  department_id?: number | null;
  status?: string | null;
  from_date?: string | null;
  to_date?: string | null;
  page?: number;
  page_size?: number;
}
