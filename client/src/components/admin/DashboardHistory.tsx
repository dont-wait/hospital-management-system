import Icon from "@/components/shared/Icon";
import type { RecentAdminAppointment } from "@/types";
import styles from "@/styles/admin.module.css";

const formatTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

interface DashboardHistoryProps {
  appointments: RecentAdminAppointment[];
}

export default function DashboardHistory({ appointments }: DashboardHistoryProps) {
  return (
    <div className={styles["recent-activity"]}>
      <h2 className={styles["activity-title"]}>Lịch Hẹn Mới Tạo</h2>
      {appointments.length === 0 ? (
        <p>Chưa có lịch hẹn.</p>
      ) : (
        <div className={styles["activity-list"]}>
          {appointments.map((appointment) => (
            <div key={appointment.id} className={styles["activity-item"]}>
              <div className={styles["activity-icon"]}>
                <Icon name="Calendar" size={16} />
              </div>
              <div className={styles["activity-content"]}>
                <p className={styles["activity-text"]}>Lịch hẹn <strong>#{appointment.id}</strong> đã được tạo</p>
                <time dateTime={appointment.createdAt} className={styles["activity-time"]}>
                  {formatTime.format(new Date(appointment.createdAt))}
                </time>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
