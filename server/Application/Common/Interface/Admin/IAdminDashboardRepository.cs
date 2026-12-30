using Application.Common.DTOs;

public interface IAdminDashboardRepository
{
    Task<ResponseAdminDashboardDTO> GetDashboardAsync(DateOnly today);
}
