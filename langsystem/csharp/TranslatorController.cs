// TranslatorController.cs
// Language: C# 12 / ASP.NET Core 8
// Role: REST API controller — exposes /api/translate endpoint

using LanguageTranslator.Services;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;

namespace LanguageTranslator.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class TranslateController(ITranslatorService translator) : ControllerBase
{
    public record TranslateInput(
        [Required, MinLength(1), MaxLength(5000)]
        string Q,
        [Required] string Source,
        [Required] string Target
    );

    /// <summary>POST /api/translate — Translates text using LibreTranslate.</summary>
    [HttpPost]
    [Produces("application/json")]
    public async Task<IActionResult> Translate(
        [FromBody] TranslateInput input,
        CancellationToken ct)
    {
        try
        {
            var result = await translator.TranslateAsync(
                input.Q, input.Source, input.Target, ct);

            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(502, new { error = $"Translation service error: {ex.Message}" });
        }
    }
}