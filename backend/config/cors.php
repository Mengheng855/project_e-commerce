<?php

// The VPS uses a legacy allowlist. The Render image accepts one frontend origin.
$frontend = rtrim(trim((string) env('FRONTEND_URL')), '/');
$legacy = env('RENDER') ? '' : (string) env('CORS_ALLOWED_ORIGINS');
$allowedOrigins = $legacy !== ''
    ? array_values(array_filter(array_map('trim', explode(',', $legacy))))
    : (preg_match('~^https?://[a-z0-9.-]+(:[0-9]+)?$~iD', $frontend) ? [$frontend] : []);

return [
    'paths' => ['api/*'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => [
        'Authorization',
        'Content-Type',
        'X-Requested-With',
        'Accept',
    ],

    'exposed_headers' => [],

    'max_age' => 600,

    'supports_credentials' => false,
];
