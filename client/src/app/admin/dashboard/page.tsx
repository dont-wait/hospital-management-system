import { cookies } from "next/headers";

import AdminContentHeader from "@/components/admin/AdminContentHeader";
import DashboardCharts from "@/components/admin/DashboardCharts";
import DashboardHistory from "@/components/admin/DashboardHistory";
import StatCard from "@/components/shared/StatCard";
import { AdminService } from "@/services/server/admin.service";
import type { AdminDashboard } from "@/types";
import styles from "@/styles/admin.module.css";

const formatCount = new Intl.NumberFormat("vi-VN");

export default async function AdminPage() {
  const token = (await cookies()).get("accessToken")?.value;
  let dashboard: AdminDashboard | null = null;

  try {
    dashboard = await AdminService.getDashboard(token);
  } catch {
    console.error("Không thể tải số liệu dashboard admin.");
  }

  return (
    <div className={styles["admin-container"]}>
      <AdminContentHeader
        title="Dashboard"
        description="Chào mừng bạn đến với trang quản trị bệnh viện"
      />
      {dashboard ? (
        <>
          <div className={styles["stats-grid"]}>
            <StatCard title="Tổng Bệnh Nhân" value={formatCount.format(dashboard.patients)} iconName="UserRound" />
            <StatCard title="Bác Sĩ" value={formatCount.format(dashboard.doctors)} iconName="Stethoscope" />
            <StatCard title="Lịch Hẹn Hôm Nay" value={formatCount.format(dashboard.appointmentsToday)} iconName="Calendar" />
            <StatCard title="Tổng Người Dùng" value={formatCount.format(dashboard.users)} iconName="Users" />
          </div>
          <DashboardCharts />
          <DashboardHistory appointments={dashboard.recentAppointments} />
        </>
      ) : (
        <p role="alert">Không thể tải số liệu dashboard. Vui lòng thử lại sau.</p>
      )}
    </div>
  );
}
