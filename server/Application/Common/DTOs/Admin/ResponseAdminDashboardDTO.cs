namespace Application.Common.DTOs;

public record ResponseAdminDashboardDTO(
    int Patients,
    int Doctors,
    int AppointmentsToday,
    int Users,
    IReadOnlyList<ResponseRecentAppointmentDTO> RecentAppointments);

public record ResponseRecentAppointmentDTO(long Id, DateTimeOffset CreatedAt);
