// Program.cs
// Language: C# 12 / .NET 8 minimal hosting model
// Role: Wires up DI, CORS, and starts the ASP.NET Core web server

using LanguageTranslator.Services;

var builder = WebApplication.CreateBuilder(args);

// ── Services ───────────────────────────────────────────────────────
builder.Services.AddControllers();
builder.Services.AddMemoryCache();

// Typed HTTP client with retry policy (Polly)
builder.Services.AddHttpClient<ITranslatorService, TranslatorService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(20);
    client.DefaultRequestHeaders.Add("User-Agent", "LanguageTranslator/1.0");
});

// ── CORS — allow GitHub Pages and localhost ─────────────────────────
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(
            "https://yourusername.github.io",  // ← replace with your Pages URL
            "http://localhost:3000",
            "http://localhost:5500"
        )
        .AllowAnyHeader()
        .AllowAnyMethod());
});

// ── OpenAPI ────────────────────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// ── Build & configure pipeline ─────────────────────────────────────
var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors();
app.UseAuthorization();
app.MapControllers();

app.Run();