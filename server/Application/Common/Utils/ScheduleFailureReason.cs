using System.Text.Json;

namespace Application.Common.Utils;

public static class ScheduleFailureReason
{
    public const string QueueUnavailable = "Không thể đưa yêu cầu xếp lịch vào hàng đợi.";
    public const string SubmissionUnavailable = "Không thể gửi yêu cầu tới dịch vụ xếp lịch.";
    public const string ProgressUnavailable = "Không thể lấy tiến độ từ dịch vụ xếp lịch.";
    public const string ResultUnavailable = "Không thể lấy hoặc lưu kết quả xếp lịch.";
    public const string InvalidInput = "Dữ liệu xếp lịch không hợp lệ. Kiểm tra danh sách bác sĩ và các thông số xếp lịch.";

    private const string InternalError = "Dịch vụ xếp lịch gặp lỗi nội bộ. Vui lòng thử lại sau.";
    private const string UnknownReason = "Không có thông tin về nguyên nhân.";

    private static readonly Dictionary<string, string> SchedulerReasons = new(StringComparer.Ordinal)
    {
        ["not_enough_doctors"] = "Không đủ bác sĩ cho ca trực. Bổ sung bác sĩ hoặc giảm số phòng hay số bác sĩ mỗi phòng.",
        ["weekly_hours_limit"] = "Không đủ bác sĩ để đáp ứng giới hạn giờ làm mỗi tuần. Bổ sung bác sĩ hoặc giảm số ca cần bố trí.",
        ["days_off_limit"] = "Có bác sĩ đăng ký nghỉ quá số ngày cho phép trong kỳ. Kiểm tra lại các ngày nghỉ.",
        ["supervisor_required"] = "Thiếu bác sĩ chính thức có giấy phép hợp lệ để giám sát bác sĩ thực tập.",
        ["invalid_license"] = "Không có bác sĩ nào có giấy phép hành nghề hợp lệ trong danh sách xếp lịch.",
        ["conflicting_days"] = "Có ngày đăng ký trực thêm trùng ngày nghỉ. Kiểm tra lại lịch đăng ký của bác sĩ.",
        ["invalid_input"] = InvalidInput,
        ["no_feasible_schedule"] = "Không tìm được lịch trực hợp lệ. Kiểm tra lại nhân sự và các ràng buộc.",
        ["internal_error"] = InternalError
    };

    public static string FromProgress(JsonElement progress)
    {
        if (progress.TryGetProperty("error_code", out var value) && value.ValueKind == JsonValueKind.String &&
            value.GetString() is { } code && SchedulerReasons.TryGetValue(code, out var reason))
        {
            return reason;
        }

        return UnknownReason;
    }

    public static string ForDisplay(string? reason)
    {
        // Older jobs may have stored raw scheduler or infrastructure exceptions.
        if (reason is null)
            return UnknownReason;

        return reason is QueueUnavailable or SubmissionUnavailable or ProgressUnavailable or ResultUnavailable ||
            SchedulerReasons.ContainsValue(reason) ? reason : UnknownReason;
    }

    public static string ToDisplayMessage(string? reason) => $"Xếp lịch thất bại: {ForDisplay(reason)}";
}
