using Application.Common.DTOs;
using Application.Common.Utils;
using Microsoft.Extensions.Logging;

namespace Application.Services.Admin;

public class AdminService : IAdminService
{
    private readonly IAdminDashboardRepository _dashboardRepository;
    private readonly ILogger<AdminService> _logger;

    public AdminService(IAdminDashboardRepository dashboardRepository, ILogger<AdminService> logger)
    {
        _dashboardRepository = dashboardRepository;
        _logger = logger;
    }

    public async Task<ServiceResult<ResponseAdminDashboardDTO>> GetDashboardAsync()
    {
        try
        {
            // AppointmentDate is a calendar date at the hospital in Vietnam (UTC+7).
            var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
            var dashboard = await _dashboardRepository.GetDashboardAsync(today);
            return ServiceResult<ResponseAdminDashboardDTO>.Success(dashboard);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not load the admin dashboard.");
            return ServiceResult<ResponseAdminDashboardDTO>.Fail("Không thể tải số liệu dashboard.");
        }
    }
}