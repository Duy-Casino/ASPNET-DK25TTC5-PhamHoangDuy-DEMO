namespace OnlineLearning.API.Common;

public static class RateLimitPolicies
{
    /// <summary>Đăng nhập/đăng ký/quên mật khẩu: 10 yêu cầu / phút / IP.</summary>
    public const string Auth = "auth";

    /// <summary>Tạo giao dịch và IPN: 60 yêu cầu / phút / IP.</summary>
    public const string Payment = "payment";

    /// <summary>Chat tư vấn phía khách (bắt đầu, gửi tin): 40 yêu cầu / phút / IP.</summary>
    public const string Chat = "chat";
}
