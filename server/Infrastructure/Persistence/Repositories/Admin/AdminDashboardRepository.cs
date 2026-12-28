using Application.Common.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Persistence.Repositories.Admin;

public class AdminDashboardRepository(AppDbContext context) : IAdminDashboardRepository
{
    public async Task<ResponseAdminDashboardDTO> GetDashboardAsync(DateOnly today)
    {
        var appointments = context.appointments.Where(appointment => appointment.DeletedAt == null);
        var patients = await context.patients.CountAsync(patient => patient.DeletedAt == null);
        var doctors = await context.doctors.CountAsync(doctor => doctor.DeletedAt == null && doctor.Employee.DeletedAt == null);
        var appointmentsToday = await appointments.CountAsync(appointment =>
            appointment.AppointmentDate == today && appointment.AppointmentStatus != nameof(AppointmentStatusEnum.Cancelled));
        var users = await context.user_accounts.CountAsync(account => account.DeletedAt == null);
        var recentAppointments = await appointments
            .OrderByDescending(appointment => appointment.CreatedAt)
            .ThenByDescending(appointment => appointment.Id)
            .Take(4)
            .Select(appointment => new ResponseRecentAppointmentDTO(appointment.Id, appointment.CreatedAt))
            .ToListAsync();

        return new ResponseAdminDashboardDTO(patients, doctors, appointmentsToday, users, recentAppointments);
    }
}
