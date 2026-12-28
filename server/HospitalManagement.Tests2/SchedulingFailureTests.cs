using System.Net;
using System.Security.Claims;
using System.Text.Json;
using Application.Common.Interface.Scheduling;
using Application.Common.Utils;
using Domain.Entities.ScheduleTask;
using Hangfire;
using Infrastructure.Http;
using Infrastructure.Services.Hangfire;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Moq.Protected;
using WebApi.Controllers.Schedule;

namespace HospitalManagement.Tests2;

public class SchedulingFailureTests
{
    [Theory]
    [InlineData("not_enough_doctors", "Không đủ bác sĩ cho ca trực. Bổ sung bác sĩ hoặc giảm số phòng hay số bác sĩ mỗi phòng.")]
    [InlineData("internal_error", "Dịch vụ xếp lịch gặp lỗi nội bộ. Vui lòng thử lại sau.")]
    [InlineData("unknown_future_code", "Không có thông tin về nguyên nhân.")]
    [InlineData(null, "Không có thông tin về nguyên nhân.")]
    public async Task WorkerSavesReasonBeforeSendingOneFailure_AndApiReturnsIt(string? errorCode, string reason)
    {
        var request = new ScheduleRequest { Id = 1, RequestedBy = Guid.NewGuid(), ServerlessRequestId = "job-1" };
        var requests = new Mock<IScheduleRequestRepository>();
        ScheduleRequest? saved = null;
        requests.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(() => saved ?? request);
        requests.Setup(x => x.UpdateAsync(request)).Callback(() => saved = new ScheduleRequest
        {
            Id = request.Id,
            Status = request.Status,
            ProgressPercent = request.ProgressPercent,
            ErrorMessage = request.ErrorMessage
        }).Returns(Task.CompletedTask);

        var serverless = new Mock<IScheduleServerlessService>(MockBehavior.Strict);
        serverless.Setup(x => x.GetProgressAsync("job-1")).ReturnsAsync(JsonSerializer.SerializeToElement(new
        {
            status = "failed",
            progress_percent = 100,
            error_code = errorCode,
            error = "Raw scheduler exception must not become the public reason."
        }));

        var client = new Mock<IClientProxy>();
        var messages = new List<JsonElement>();
        client.Setup(x => x.SendCoreAsync("ReceiveSchedulingUpdate", It.IsAny<object?[]>(), It.IsAny<CancellationToken>()))
            .Callback<string, object?[], CancellationToken>((_, args, _) =>
            {
                Assert.Equal(reason, saved?.ErrorMessage);
                messages.Add(JsonSerializer.Deserialize<JsonElement>(Assert.IsType<string>(args[1])));
            }).Returns(Task.CompletedTask);
        var hub = new Mock<IHubContext<SchedulingHub>>();
        hub.Setup(x => x.Clients.Group(request.RequestedBy.ToString())).Returns(client.Object);

        var employees = Mock.Of<IEmployeeRepository>();
        using var services = CreateWorkerServices(requests.Object, serverless.Object, employees, hub.Object, Mock.Of<IRoomRepository>());
        var job = new AutoSchedulingHangfireJob(services.GetRequiredService<IServiceScopeFactory>(), employees,
            Mock.Of<IBackgroundJobClient>(), NullLogger<AutoSchedulingHangfireJob>.Instance);

        await job.ExecuteAsync(request.Id);

        var message = $"Xếp lịch thất bại: {reason}";
        var notification = Assert.Single(messages);
        Assert.Equal("Error", notification.GetProperty("NotificationType").GetString());
        Assert.Equal(message, notification.GetProperty("Message").GetString());

        var controller = CreateController(requests.Object, serverless.Object, employees, "admin");
        var result = Assert.IsType<JsonResult>(await controller.GetAutoScheduleResult("1"));
        Assert.Equal(409, result.StatusCode);
        Assert.Equal(message, Assert.IsType<ApiResponse<string>>(result.Value).Message);
        var progress = Assert.IsType<OkObjectResult>(await controller.GetAutoScheduleProgress("1"));
        var body = JsonSerializer.SerializeToElement(progress.Value);
        Assert.Equal("failed", body.GetProperty("status").GetString());
        Assert.Equal(message, body.GetProperty("message").GetString());
        serverless.Verify(x => x.GetProgressAsync("job-1"), Times.Once);
    }

    [Fact]
    public async Task LegacyInternalErrorIsNotReturnedToTheUi()
    {
        var request = new ScheduleRequest { Id = 1, Status = "FAILED", ErrorMessage = "Legacy exception details" };
        var requests = new Mock<IScheduleRequestRepository>();
        requests.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(request);
        requests.Setup(x => x.GetPagedByFilterAsync(null, null, null, null, 1, 10))
            .ReturnsAsync((new List<ScheduleRequest> { request }, 1));
        var employees = new Mock<IEmployeeRepository>();
        employees.Setup(x => x.GetEmployeeByIdAsync(It.IsAny<Guid>()))
            .ReturnsAsync(new UserAccount { Employee = new Employee() });
        var controller = CreateController(requests.Object, Mock.Of<IScheduleServerlessService>(), employees.Object, "admin");

        var progress = Assert.IsType<OkObjectResult>(await controller.GetAutoScheduleProgress("1"));
        var body = JsonSerializer.SerializeToElement(progress.Value);
        Assert.Equal("Không có thông tin về nguyên nhân.", body.GetProperty("error").GetString());
        var result = Assert.IsType<JsonResult>(await controller.GetAutoScheduleResult("1"));
        Assert.Equal("Xếp lịch thất bại: Không có thông tin về nguyên nhân.", Assert.IsType<ApiResponse<string>>(result.Value).Message);
        var history = Assert.IsType<JsonResult>(await controller.GetScheduleRequestHistory());
        var entry = Assert.Single(Assert.IsType<ApiResponse<ResponseScheduleRequestHistoryDTO>>(history.Value).Data!.Items);
        Assert.Equal("Không có thông tin về nguyên nhân.", entry.ErrorMessage);
    }

    [Fact]
    public async Task RejectedSchedulerInputSavesSafeReasonWithoutRetrying()
    {
        var request = new ScheduleRequest { Id = 1, RequestPayload = """{"doctors":[]}""" };
        var requests = new Mock<IScheduleRequestRepository>();
        requests.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(request);
        var handler = new Mock<HttpMessageHandler>();
        handler.Protected().Setup<Task<HttpResponseMessage>>("SendAsync",
                ItExpr.IsAny<HttpRequestMessage>(), ItExpr.IsAny<CancellationToken>())
            .ReturnsAsync(new HttpResponseMessage(HttpStatusCode.UnprocessableEntity)
            {
                Content = new StringContent("Raw validation response")
            });
        using var http = new HttpClient(handler.Object) { BaseAddress = new Uri("http://scheduler:8000") };
        var serverless = new ScheduleServerlessService(http, NullLogger<ScheduleServerlessService>.Instance, new ConfigurationBuilder().Build());
        var employees = Mock.Of<IEmployeeRepository>();
        using var services = CreateWorkerServices(requests.Object, serverless, employees, Mock.Of<IHubContext<SchedulingHub>>(), Mock.Of<IRoomRepository>());
        var job = new AutoSchedulingHangfireJob(services.GetRequiredService<IServiceScopeFactory>(), employees,
            Mock.Of<IBackgroundJobClient>(), NullLogger<AutoSchedulingHangfireJob>.Instance);

        await job.ExecuteAsync(1);

        Assert.Equal("FAILED", request.Status);
        Assert.Equal("Dữ liệu xếp lịch không hợp lệ. Kiểm tra danh sách bác sĩ và các thông số xếp lịch.", request.ErrorMessage);
    }

    [Fact]
    public async Task ResultAndProgressDoNotRevealFailureToAnotherDepartment()
    {
        var request = new ScheduleRequest { Id = 1, DepartmentId = 2, Status = "FAILED", ErrorMessage = "Lý do của khoa khác" };
        var requests = new Mock<IScheduleRequestRepository>();
        requests.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(request);
        var employees = new Mock<IEmployeeRepository>();
        employees.Setup(x => x.GetEmployeeByIdAsync(It.IsAny<Guid>()))
            .ReturnsAsync(new UserAccount { Employee = new Employee { DepartmentId = 3 } });
        var controller = CreateController(requests.Object, Mock.Of<IScheduleServerlessService>(), employees.Object, "hod");

        Assert.IsType<ForbidResult>(await controller.GetAutoScheduleResult("1"));
        Assert.IsType<ForbidResult>(await controller.GetAutoScheduleProgress("1"));
    }

    [Fact]
    public async Task RunningJobDoesNotExposeACompleteResultBeforeWorkerSavesIt()
    {
        var requests = new Mock<IScheduleRequestRepository>();
        requests.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new ScheduleRequest { Id = 1, Status = "running", ServerlessRequestId = "job-1" });
        var controller = CreateController(requests.Object, new Mock<IScheduleServerlessService>(MockBehavior.Strict).Object,
            Mock.Of<IEmployeeRepository>(), "admin");

        var result = Assert.IsType<JsonResult>(await controller.GetAutoScheduleResult("1"));
        Assert.Equal(409, result.StatusCode);
        Assert.Equal("Lịch chưa sẵn sàng hoặc job đang chạy.", Assert.IsType<ApiResponse<string>>(result.Value).Message);
    }

    [Fact]
    public async Task SignalRFailureDoesNotStopSchedulingOrHideCompletedResult()
    {
        var request = new ScheduleRequest { Id = 1, DepartmentId = 1, RequestedBy = Guid.NewGuid(), ServerlessRequestId = "job-1" };
        var requests = new Mock<IScheduleRequestRepository>();
        requests.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(request);
        var saves = new List<string>();
        requests.Setup(x => x.UpdateAsync(request)).Callback(() => saves.Add(request.Status)).Returns(Task.CompletedTask);

        var serverless = new Mock<IScheduleServerlessService>();
        serverless.SetupSequence(x => x.GetProgressAsync("job-1"))
            .ReturnsAsync(JsonSerializer.SerializeToElement(new { status = "running", progress_percent = 50 }))
            .ReturnsAsync(JsonSerializer.SerializeToElement(new { status = "completed", progress_percent = 100 }));
        var schedule = JsonSerializer.SerializeToElement(new { selected = new { assignments = Array.Empty<object>() } });
        serverless.Setup(x => x.GetScheduleAsync("job-1")).ReturnsAsync(schedule);
        serverless.Setup(x => x.GetMetricsAsync("job-1")).ReturnsAsync(JsonSerializer.SerializeToElement(new { }));

        var unreachableClient = new Mock<IClientProxy>();
        unreachableClient.Setup(x => x.SendCoreAsync("ReceiveSchedulingUpdate", It.IsAny<object?[]>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new IOException("SignalR unavailable"));
        var hub = new Mock<IHubContext<SchedulingHub>>();
        hub.Setup(x => x.Clients.Group(It.IsAny<string>())).Returns(unreachableClient.Object);
        var rooms = new Mock<IRoomRepository>();
        rooms.Setup(x => x.GetRoomByDepartmentIdAsync(1)).ReturnsAsync(new List<Room>());

        var employees = Mock.Of<IEmployeeRepository>();
        using var services = CreateWorkerServices(requests.Object, serverless.Object, employees, hub.Object, rooms.Object);
        var job = new AutoSchedulingHangfireJob(services.GetRequiredService<IServiceScopeFactory>(), employees,
            Mock.Of<IBackgroundJobClient>(), NullLogger<AutoSchedulingHangfireJob>.Instance);

        await job.ExecuteAsync(1);

        Assert.Equal(new[] { "running", "COMPLETED" }, saves);
        Assert.Null(request.ErrorMessage);
        var controller = CreateController(requests.Object, serverless.Object, employees, "admin");
        var result = Assert.IsType<ContentResult>(await controller.GetAutoScheduleResult("1"));
        Assert.Equal(schedule.GetRawText(), result.Content);
    }

    private static ServiceProvider CreateWorkerServices(
        IScheduleRequestRepository requests, IScheduleServerlessService serverless, IEmployeeRepository employees,
        IHubContext<SchedulingHub> hub, IRoomRepository rooms) =>
        new ServiceCollection()
            .AddSingleton(requests)
            .AddSingleton(serverless)
            .AddSingleton(employees)
            .AddSingleton(rooms)
            .AddSingleton(Mock.Of<ITaskItemService>())
            .AddSingleton(new SignalRService(Mock.Of<IHubContext<NotificationHub>>(), hub))
            .BuildServiceProvider();

    private static ScheduleController CreateController(IScheduleRequestRepository requests, IScheduleServerlessService serverless,
        IEmployeeRepository employees, string role) => new(Mock.Of<ITaskItemService>(), requests, Mock.Of<IAutoSchedulingBackgroundService>(),
        serverless, employees, NullLogger<ScheduleController>.Instance)
    {
        ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity([
                    new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
                    new Claim(ClaimTypes.Role, role)
                ], "test"))
            }
        }
    };
}
