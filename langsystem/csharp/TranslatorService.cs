// TranslatorService.cs
// Language: C# 12 / .NET 8
// Role: Typed HTTP service that calls the LibreTranslate API

using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Caching.Memory;

namespace LanguageTranslator.Services;

// ── Request / Response DTOs ────────────────────────────────────────

public record TranslateRequest(
    [property: JsonPropertyName("q")]      string Text,
    [property: JsonPropertyName("source")] string Source,
    [property: JsonPropertyName("target")] string Target,
    [property: JsonPropertyName("format")] string Format = "text"
);

public record DetectedLanguage(
    [property: JsonPropertyName("confidence")] double Confidence,
    [property: JsonPropertyName("language")]   string Language
);

public record TranslateResponse(
    [property: JsonPropertyName("translatedText")]   string TranslatedText,
    [property: JsonPropertyName("detectedLanguage")] DetectedLanguage? DetectedLanguage
);

// ── Service ────────────────────────────────────────────────────────

public interface ITranslatorService
{
    Task<TranslateResponse> TranslateAsync(
        string text, string source, string target,
        CancellationToken ct = default);
}

public sealed class TranslatorService(
    HttpClient http,
    IMemoryCache cache,
    ILogger<TranslatorService> logger) : ITranslatorService
{
    private static readonly Uri ApiUri =
        new("https://translate.argosopentech.com/translate");

    private const int MaxLength = 5000;
    private static readonly TimeSpan CacheTtl = TimeSpan.FromHours(1);

    public async Task<TranslateResponse> TranslateAsync(
        string text, string source, string target,
        CancellationToken ct = default)
    {
        // Validate
        if (string.IsNullOrWhiteSpace(text))
            throw new ArgumentException("Text must not be empty.", nameof(text));
        if (text.Length > MaxLength)
            throw new ArgumentException($"Text exceeds {MaxLength} characters.", nameof(text));

        // Cache key
        var cacheKey = $"translate:{source}:{target}:{text.GetHashCode()}";

        if (cache.TryGetValue(cacheKey, out TranslateResponse? cached))
        {
            logger.LogInformation("Cache hit for key {Key}", cacheKey);
            return cached!;
        }

        // Call API
        var request = new TranslateRequest(text, source, target);

        var response = await http.PostAsJsonAsync(ApiUri, request, ct);
        response.EnsureSuccessStatusCode();

        var result = await response.Content
            .ReadFromJsonAsync<TranslateResponse>(cancellationToken: ct)
            ?? throw new InvalidOperationException("Empty response from translation API.");

        // Cache result
        cache.Set(cacheKey, result, CacheTtl);
        logger.LogInformation("Translated {Length} chars ({Src}→{Tgt})",
            text.Length, source, target);

        return result;
    }
}