# Language Translator

Free multi-language translator powered by [LibreTranslate](https://libretranslate.com).
No API key required.

## Supported backends

| Backend | Language | When to use |
|---------|----------|-------------|
| JavaScript | ES2022 | GitHub Pages (no server) |
| PHP proxy | PHP 8.1+ | Shared hosting / cPanel |
| C# / ASP.NET | .NET 8 | VPS / Azure / Railway |

## Deploy on GitHub Pages (JS only)

1. Fork or create a new repo
2. Push all files — `index.html` must be in the root
3. Go to **Settings → Pages → Source → main / root**
4. Live at `https://yourusername.github.io/language-translator`

## Run PHP backend

```bash
# Any PHP 8.1+ host — just drop php/translate.php into your web root
# Then update PHP_PROXY in js/translator.js to point to it
```

## Run C# backend

```bash
cd csharp
dotnet run
# Runs on http://localhost:5000
# Swagger UI at http://localhost:5000/swagger
```

Update `CSHARP_API` in `js/translator.js` to your deployed URL,
then select the **C# / ASP.NET** tab in the UI.

## Architecture

```
Browser (index.html + translator.js)
    │
    ├─── [JS tab]  ──────────────────► LibreTranslate API (direct)
    │
    ├─── [PHP tab] ──► translate.php ► LibreTranslate API (proxied + cached)
    │
    └─── [C# tab]  ──► ASP.NET Core ► LibreTranslate API (proxied + cached)
```