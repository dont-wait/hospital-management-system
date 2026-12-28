using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Application.Common.DTOs;
using Application.Common.Utils;

namespace WebApi.Controllers.Admin;

[Route("api/[controller]")]
[ApiController]
public class AdminController : ControllerBase
{
    private readonly IAdminService _adminService;
    private readonly IUserAccountService _userAccountService;
    private readonly ILogger<AdminController> _logger;

    public AdminController(IAdminService adminService, IUserAccountService userAccountService, ILogger<AdminController> logger)
    {
        _adminService = adminService;
        _userAccountService = userAccountService;
        _logger = logger;
    }

    [HttpGet("dashboard")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> GetDashboardAsync()
    {
        try
        {
            var result = await _adminService.GetDashboardAsync();
            if (!result.IsSuccess)
                return new JsonResult(new ApiResponse<ResponseAdminDashboardDTO>(500, result.Message)) { StatusCode = 500 };

            return new JsonResult(new ApiResponse<ResponseAdminDashboardDTO>(200, "Lấy số liệu dashboard thành công", result.Data)) { StatusCode = 200 };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not return the admin dashboard.");
            return new JsonResult(new ApiResponse<ResponseAdminDashboardDTO>(500, "Không thể tải số liệu dashboard.")) { StatusCode = 500 };
        }
    }

    [HttpGet("patients")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> GetAllPatientsAsync()
    {
        try
        {
            var result = await _userAccountService.GetAllPatientsAsync();

            if (!result.IsSuccess)
                return new JsonResult(new ApiResponse<List<ResponseUserDTO>>(404, result.Message)) { StatusCode = 404 };

            return new JsonResult(new ApiResponse<List<ResponseUserDTO>>(200, "Lấy danh sách bệnh nhân thành công", result.Data)) { StatusCode = 200 };
        }
        catch
        {
            return new JsonResult(new ApiResponse<List<ResponseUserDTO>>(500, "Đã xảy ra lỗi trong quá trình xử lý yêu cầu.")) { StatusCode = 500 };
        }
    }
}
