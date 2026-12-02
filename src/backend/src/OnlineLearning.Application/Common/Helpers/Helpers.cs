using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Ganss.Xss;

namespace OnlineLearning.Application.Common.Helpers;

public static partial class SlugHelper
{
    /// <summary>"Lập trình C# cơ bản" → "lap-trinh-c-co-ban".</summary>
    public static string Slugify(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;

        var text = input.Trim().ToLowerInvariant().Replace('đ', 'd');
        var normalized = text.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);
        foreach (var c in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }

        var slug = NonAlphaNumeric().Replace(sb.ToString().Normalize(NormalizationForm.FormC), "-").Trim('-');
        return slug.Length > 200 ? slug[..200].TrimEnd('-') : slug;
    }

    /// <summary>
    /// Chuẩn hóa để tìm kiếm tương đối: chữ thường, bỏ dấu tiếng Việt, gộp khoảng trắng.
    /// "Thuyết Trình  Chuyên nghiệp" → "thuyet trinh chuyen nghiep"; người dùng gõ có dấu hay không dấu, hoa hay thường đều khớp.
    /// </summary>
    public static string NormalizeSearch(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        var text = input.Trim().ToLowerInvariant().Replace('đ', 'd').Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(text.Length);
        foreach (var c in text)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }
        return NonAlphaNumeric().Replace(sb.ToString().Normalize(NormalizationForm.FormC), " ").Trim();
    }

    /// <summary>Tách từ khóa đã chuẩn hóa thành các từ (tối đa 8 từ), mỗi từ phải xuất hiện trong nội dung được tìm.</summary>
    public static string[] SearchTerms(string? keyword) =>
        NormalizeSearch(keyword).Split(' ', StringSplitOptions.RemoveEmptyEntries).Distinct().Take(8).ToArray();

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlphaNumeric();
}

public static class CodeGenerator
{
    // Bỏ các ký tự dễ nhầm: 0/O, 1/I/L
    private const string Alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

    public static string Random(int length)
    {
        Span<char> chars = stackalloc char[length];
        for (var i = 0; i < length; i++)
            chars[i] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
        return new string(chars);
    }

    /// <summary>Mã đơn hàng: EDV + yyMMdd + 6 ký tự, ví dụ EDV261104K7M2QX.</summary>
    public static string OrderCode(DateTime utcNow) => $"EDV{utcNow:yyMMdd}{Random(6)}";

    /// <summary>Mã chứng chỉ: EDV-2026-7F3K9QX2.</summary>
    public static string CertificateCode(DateTime utcNow) => $"EDV-{utcNow:yyyy}-{Random(8)}";
}

public static class ContentSanitizer
{
    private static readonly HtmlSanitizer Sanitizer = CreateSanitizer();

    private static HtmlSanitizer CreateSanitizer()
    {
        var s = new HtmlSanitizer();
        s.AllowedSchemes.Clear();
        s.AllowedSchemes.Add("https");
        s.AllowedSchemes.Add("http");
        s.AllowedSchemes.Add("mailto");
        s.AllowedAttributes.Remove("style");
        s.AllowedCssProperties.Clear();
        return s;
    }

    /// <summary>Lọc HTML do người dùng nhập (mô tả khóa học, bài viết) để chống XSS.</summary>
    public static string? SanitizeHtml(string? html) =>
        string.IsNullOrWhiteSpace(html) ? null : Sanitizer.Sanitize(html);

    public static string? ToJsonList(IEnumerable<string>? items)
    {
        var list = items?.Select(i => i.Trim()).Where(i => i.Length > 0).ToList();
        return list is { Count: > 0 } ? JsonSerializer.Serialize(list) : null;
    }

    public static List<string> FromJsonList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch (JsonException) { return []; }
    }
}

/// <summary>Ghi tệp CSV mở được bằng Excel (UTF-8 có BOM, dấu phẩy).</summary>
public static class CsvExport
{
    /// <summary>Trích một ô an toàn: bọc ngoặc kép và vô hiệu hóa công thức Excel (=, +, -, @).</summary>
    public static string Field(string? value)
    {
        if (string.IsNullOrEmpty(value)) return "";
        var v = value.Replace("\"", "\"\"");
        if (v[0] is '=' or '+' or '-' or '@' or '\t' or '\r') v = "'" + v;
        return $"\"{v}\"";
    }

    public static string Money(decimal value) => value.ToString("0", System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>Thời gian UTC → giờ Việt Nam dạng yyyy-MM-dd HH:mm:ss.</summary>
    public static string Time(DateTime? utc) =>
        utc is { } t ? t.AddHours(7).ToString("yyyy-MM-dd HH:mm:ss", System.Globalization.CultureInfo.InvariantCulture) : "";

    public static byte[] ToBytes(System.Text.StringBuilder sb) =>
        [.. System.Text.Encoding.UTF8.GetPreamble(), .. System.Text.Encoding.UTF8.GetBytes(sb.ToString())];
}
