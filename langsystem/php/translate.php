<?php
/**
 * translate.php
 * Language: PHP 8.1+
 * Role: Server-side proxy — forwards requests to LibreTranslate,
 *       hides the API endpoint, adds CORS headers, and caches results.
 *
 * Deploy on: any PHP host (shared hosting, cPanel, VPS, etc.)
 * Note: GitHub Pages is static-only — host this separately if needed.
 */

declare(strict_types=1);

// ── CORS headers (allow your GitHub Pages domain) ─────────────────
header("Access-Control-Allow-Origin: *");          // restrict to your domain in production
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=utf-8");

// Handle preflight
if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed"]);
    exit;
}

// ── Config ────────────────────────────────────────────────────────
const API_URL    = "https://translate.argosopentech.com/translate";
const MAX_LENGTH = 5000;
const CACHE_DIR  = __DIR__ . "/../cache/";
const CACHE_TTL  = 3600; // seconds (1 hour)

// ── Parse & validate input ─────────────────────────────────────────
$raw  = file_get_contents("php://input");
$body = json_decode($raw, true);

if (!$body || !isset($body["q"], $body["source"], $body["target"])) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields: q, source, target"]);
    exit;
}

$q      = trim((string) $body["q"]);
$source = preg_replace("/[^a-z]/", "", strtolower((string) $body["source"]));
$target = preg_replace("/[^a-z]/", "", strtolower((string) $body["target"]));
$format = "text";

if (strlen($q) === 0 || strlen($q) > MAX_LENGTH) {
    http_response_code(400);
    echo json_encode(["error" => "Text must be between 1 and " . MAX_LENGTH . " characters"]);
    exit;
}

// ── Cache check ────────────────────────────────────────────────────
$cacheKey  = md5("{$q}|{$source}|{$target}");
$cachePath = CACHE_DIR . $cacheKey . ".json";

if (is_dir(CACHE_DIR) && is_readable($cachePath)) {
    $mtime = filemtime($cachePath);
    if (time() - $mtime < CACHE_TTL) {
        echo file_get_contents($cachePath);
        exit;
    }
}

// ── Forward request to LibreTranslate ─────────────────────────────
$payload = json_encode([
    "q"      => $q,
    "source" => $source,
    "target" => $target,
    "format" => $format,
]);

$context = stream_context_create([
    "http" => [
        "method"  => "POST",
        "header"  => "Content-Type: application/json\r\nContent-Length: " . strlen($payload),
        "content" => $payload,
        "timeout" => 15,
        "ignore_errors" => true,
    ],
]);

$response   = file_get_contents(API_URL, false, $context);
$httpStatus = 200;

// Parse HTTP status from response headers
if (isset($http_response_header)) {
    foreach ($http_response_header as $header) {
        if (preg_match('/HTTP\/\d+\.\d+\s+(\d+)/', $header, $m)) {
            $httpStatus = (int) $m[1];
            break;
        }
    }
}

if ($response === false || $httpStatus >= 500) {
    http_response_code(502);
    echo json_encode(["error" => "Translation service unavailable. Please try again."]);
    exit;
}

if ($httpStatus !== 200) {
    http_response_code($httpStatus);
    echo $response;
    exit;
}

// ── Cache successful response ──────────────────────────────────────
if (!is_dir(CACHE_DIR)) {
    @mkdir(CACHE_DIR, 0755, true);
}
@file_put_contents($cachePath, $response);

// ── Return result ──────────────────────────────────────────────────
echo $response;