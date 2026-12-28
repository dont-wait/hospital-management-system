using System.Text.Json;

namespace Application.Common.Utils;

public static class ScheduleFailureReason
{
    private const string UnknownReason = "Không có thông tin về nguyên nhân.";

    public static string FromProgress(JsonElement progress)
    {
        var reason = progress.TryGetProperty("error", out var error) && error.ValueKind == JsonValueKind.String
            ? error.GetString()?.Trim()
            : null;

        return string.IsNullOrEmpty(reason) ? UnknownReason : reason;
    }

    public static string ToDisplayMessage(string? reason) =>
        $"Xếp lịch thất bại: {(string.IsNullOrWhiteSpace(reason) ? UnknownReason : reason)}";
}
