using Application.Common.DTOs;
using Application.Common.Utils;

public interface IAdminService
{
    Task<ServiceResult<ResponseAdminDashboardDTO>> GetDashboardAsync();
}