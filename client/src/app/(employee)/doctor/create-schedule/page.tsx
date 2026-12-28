'use client';

import { CreateSheduleHeader } from '@/components/employee/doctor/hod/create-schedule/CreateSheduleHeader';
import { SoftConstraintCard } from '@/components/employee/doctor/hod/create-schedule/SoftConstraintCard';
import { ApproveLeaveRequestCard } from '@/components/employee/doctor/hod/create-schedule/ApproveLeaveRequest';
import { SoftConstraintConfig, SoftConstraintScheduleConfig } from '@/config';
import { PreviewScheduleCard } from '@/components/employee/doctor/hod/create-schedule/PreviewScheduleCard';
import { useForm, FormProvider } from 'react-hook-form';
import styles from "@/styles/create-schedule.module.css";
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AuthUserWithoutTokens, CreateScheduleRequest, DoctorRequest, Employee, PreviewScheduleResult } from '@/types';
import { useUserAuthContext } from '@/contexts';
import { EmployeeService } from '@/services/employee.service';
import { toast } from 'react-toastify';
import { DepartmentService } from '@/services/department.service';
import { ScheduleService } from '@/services/schedule.service';
import {
	offReceiveSchedulingUpdate,
	onReceiveSchedulingUpdate,
	startSchedulingConnection,
} from '@/services/signalr.service';

const SOFT_CONSTRAINT_FORM_ID = 'soft-constraint-form';
const SCHEDULE_REQUEST_ID_KEY = "schedule_request_id";
const SCHEDULE_PREVIEW_CACHE_KEY = "schedule_preview_cache";
const SCHEDULE_RESULT_REQUEST_ID_KEY = "schedule_result_request_id";

type ScheduleRealtimePayload = {
	title: string;
	message: string;
	notificationType: string;
	createdAt: string;
	data: {
		requestId?: number | string;
		progressPercent?: number;
		status?: string;
	};
};

type ScheduleRealtimePayloadRaw = {
	title?: string;
	message?: string;
	notificationType?: string;
	createdAt?: string;
	data?: {
		requestId?: number | string;
		progressPercent?: number;
		status?: string;
	};
	Title?: string;
	Message?: string;
	NotificationType?: string;
	CreatedAt?: string;
	Data?: {
		requestId?: number | string;
		progressPercent?: number;
		status?: string;
	};
};

const normalizeRealtimePayload = (raw: ScheduleRealtimePayloadRaw): ScheduleRealtimePayload => {
	const data = raw.data ?? raw.Data ?? {};

	return {
		title: raw.title ?? raw.Title ?? "",
		message: raw.message ?? raw.Message ?? "",
		notificationType: raw.notificationType ?? raw.NotificationType ?? "",
		createdAt: raw.createdAt ?? raw.CreatedAt ?? "",
		data: {
			requestId: data.requestId,
			progressPercent: data.progressPercent,
			status: data.status,
		},
	};
};

export default function CreateSchedulePage() {
	const [doctors, setDoctors] = useState<AuthUserWithoutTokens[]>([]);
	const [roomQuantity, setRoomQuantity] = useState<number>(0);
	const [requestId, setRequestId] = useState<string | null>(null);
	const [isPollingProgress, setIsPollingProgress] = useState<boolean>(false);
	const [progressPercent, setProgressPercent] = useState<number>(0);
	const [progressMessage, setProgressMessage] = useState<string>("");
	const [previewSchedule, setPreviewSchedule] = useState<PreviewScheduleResult | null>(null);
	const [resultRequestId, setResultRequestId] = useState<string | null>(() => {
		if (typeof window === "undefined") return null;
		return window.localStorage.getItem(SCHEDULE_RESULT_REQUEST_ID_KEY);
	});
	const terminalStatusRef = useRef<"completed" | "failed" | null>(null);
	const requestIdRef = useRef<string | null>(null);

	const { user } = useUserAuthContext();
	const hod = user as Employee;

	const stopPolling = useCallback(() => {
		setIsPollingProgress(false);
	}, []);

	const finishFailed = useCallback((message?: string | null) => {
		terminalStatusRef.current = "failed";
		stopPolling();
		setRequestId(null);
		requestIdRef.current = null;
		window.localStorage.removeItem(SCHEDULE_REQUEST_ID_KEY);
		toast.error(message || "Xếp lịch thất bại");
	}, [stopPolling]);

	const finishCompleted = useCallback(async (id: string, restoring?: boolean) => {
		terminalStatusRef.current = "completed";
		try {
			const schedule = await ScheduleService.getSchedule(id);
			if (requestIdRef.current !== id) return;
			if (!("selected" in schedule)) {
				throw new Error(schedule.message || "Không thể lấy dữ liệu lịch trực");
			}

			setPreviewSchedule(schedule);
			window.localStorage.setItem(SCHEDULE_PREVIEW_CACHE_KEY, JSON.stringify(schedule));
			window.localStorage.setItem(SCHEDULE_RESULT_REQUEST_ID_KEY, id);
			setResultRequestId(id);
			setProgressPercent(100);
			setProgressMessage(restoring ? "Đã tải lịch đã tạo trước đó" : "Đã tạo lịch xong");
			stopPolling();
			requestIdRef.current = null;
			window.localStorage.removeItem(SCHEDULE_REQUEST_ID_KEY);
			if (!restoring) toast.success("Đã tạo lịch tự động thành công");
		} catch {
			if (requestIdRef.current !== id) return;
			terminalStatusRef.current = null;
			setProgressMessage("Đã hoàn tất xử lý, đang chờ dữ liệu lịch sẵn sàng...");
		}
	}, [stopPolling]);

	const applyProgress = useCallback((
		id: string,
		status: string | undefined,
		percent: number,
		message?: string | null,
		restoring?: boolean,
	) => {
		if (requestIdRef.current !== id || terminalStatusRef.current) return;

		setProgressPercent(Number.isFinite(percent) ? Math.min(Math.max(percent, 0), 100) : 0);
		setProgressMessage(message || "Đang xử lý xếp lịch...");

		const state = status?.toLowerCase();
		if (state === "failed") {
			finishFailed(message);
		} else if (state === "completed") {
			return finishCompleted(id, restoring);
		}
	}, [finishCompleted, finishFailed]);

	const startRealtimeTracking = useCallback((id: string, restoring = false) => {
		terminalStatusRef.current = null;
		requestIdRef.current = id;
		setRequestId(id);
		setIsPollingProgress(true);
		setProgressPercent(0);
		setProgressMessage(restoring ? "Đang cập nhật tiến độ..." : "Đã gửi yêu cầu, đang chờ cập nhật...");

		// A terminal event can arrive before the POST returns its request ID.
		void ScheduleService.getScheduleProgress(id)
			.then(({ status, progress_percent, message }) => applyProgress(id, status, progress_percent, message, restoring))
			.catch(() => {
				// If the status read fails, keep listening for realtime updates.
			});
	}, [applyProgress]);
	
	useEffect(() => {
		if (!hod?.departmentId) return;

		const fetchData = async () => {
			try {
				const [employeesData, roomData] = await Promise.all([
					EmployeeService.getAllEmployees("doctor", hod.departmentId),
					DepartmentService.getRoomsByDepartmentId(hod.departmentId),
				]);
				setDoctors(employeesData);
				setRoomQuantity(roomData.length);

			} catch (error) {
				void error;
				toast.error("Không thể tải dữ liệu");
			}
		};

		fetchData();
	}, [hod?.departmentId]);

	useEffect(() => {
		const cachedPreviewText = window.localStorage.getItem(SCHEDULE_PREVIEW_CACHE_KEY);
		if (cachedPreviewText) {
			try {
				const cachedPreview = JSON.parse(cachedPreviewText) as PreviewScheduleResult;
				if (cachedPreview.selected) {
					setPreviewSchedule(cachedPreview);
					setProgressPercent(100);
					setProgressMessage("Đã tải lịch đã tạo trước đó");
				}
			} catch (error) {
				void error;
				window.localStorage.removeItem(SCHEDULE_PREVIEW_CACHE_KEY);
			}
		}

		const storedRequestId = window.localStorage.getItem(SCHEDULE_REQUEST_ID_KEY);
		if (storedRequestId) startRealtimeTracking(storedRequestId, true);
	}, [startRealtimeTracking]);

	useEffect(() => {
		if (!hod?.employeeId) return;

		onReceiveSchedulingUpdate((_, message) => {
			try {
				const raw = JSON.parse(message) as ScheduleRealtimePayloadRaw;
				const payload = normalizeRealtimePayload(raw);
				const { requestId, progressPercent, status } = payload.data;
				if (requestId == null) return;

				void applyProgress(String(requestId), status, Number(progressPercent ?? 0), payload.message);
			} catch {
				// Ignore malformed realtime messages.
			}
		});

		void startSchedulingConnection(hod.employeeId).catch(() => {
			// Sẽ tự reconnect theo cấu hình SignalR.
		});

		return () => {
			offReceiveSchedulingUpdate();
		};
	}, [applyProgress, hod?.employeeId]);

	const method = useForm<SoftConstraintScheduleConfig>({
		defaultValues: {
			...SoftConstraintConfig.reduce((acc, constraint) => {
				acc[constraint.key] = constraint.defaultValue;
				return acc;
			}
			, {} as Record<string, string | number>)
		}
	});

	const onSubmit = async (data: SoftConstraintScheduleConfig) => {
		stopPolling();
		setPreviewSchedule(null);
		setProgressPercent(0);
		setProgressMessage("");
		setRequestId(null);
		requestIdRef.current = null;
		terminalStatusRef.current = null;
		window.localStorage.removeItem(SCHEDULE_PREVIEW_CACHE_KEY);
		window.localStorage.removeItem(SCHEDULE_REQUEST_ID_KEY);
		window.localStorage.removeItem(SCHEDULE_RESULT_REQUEST_ID_KEY);
		setResultRequestId(null);

		const doctorsData = doctors.map<DoctorRequest>(doc => {
			if (doc.employee) {
				const d = doc.employee;
				return {
					id: d.employeeId,
					name: `${d.firstName} ${d.lastName}`,
					experiences: d.experienceYears,
					department_id: String(d.departmentId),
					specialization: d.specialization,
					days_off: [],
					preferred_extra_days: [],
					has_valid_license: true,
					is_intern: false
				}
			}

			return {
				id: '',
				name: '',
				experiences: 0,
				department_id: '',
				specialization: '',
				days_off: [],
				preferred_extra_days: [],
				has_valid_license: true,
				is_intern: false
			};
		});

		const requestData: CreateScheduleRequest = {
			...data,
			rooms_per_shift: roomQuantity,
			doctors: doctorsData
		}

		const result = await ScheduleService.createScheduleAuto(requestData);
		if (result.status === "failed") {	
			toast.error(result.message);
			return;
		}

		window.localStorage.setItem(SCHEDULE_REQUEST_ID_KEY, result.data.request_id);
		startRealtimeTracking(result.data.request_id);
	}

	return (
		<>
			<FormProvider {...method}>
				<CreateSheduleHeader formId={SOFT_CONSTRAINT_FORM_ID} />
				<div className="flex flex-col lg:flex-row lg:h-[400px] gap-6 my-6">
					<form 
						id={SOFT_CONSTRAINT_FORM_ID}
						onSubmit={method.handleSubmit(onSubmit)}
						className={`${styles["schedule-container"]} ${styles["soft-constraint-form"]}`}
					>
						<SoftConstraintCard softConstraints={SoftConstraintConfig} />
					</form>
					<ApproveLeaveRequestCard />
				</div>
			</FormProvider>
			<PreviewScheduleCard
				doctors={doctors}
				scheduleResult={previewSchedule}
				isPollingProgress={isPollingProgress}
				progressPercent={progressPercent}
			/>

			{previewSchedule && (requestId || resultRequestId) ? (
				<div className="mt-6 flex justify-end">
					<Link
						href={`/doctor/schedule-result/${requestId ?? resultRequestId}`}
						className="bg-teal-700 rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-teal-800"
					>
						Xem chi tiết kết quả (Pareto · Chỉ số · Thống kê)
					</Link>
				</div>
			) : null}
		</>
	);
}
