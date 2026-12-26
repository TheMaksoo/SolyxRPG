<?php

return [
    'enabled' => (bool) env('SOLYX_RPG_HEALTH_ENABLED', false),
    // SHA-256 of a dedicated randomly generated collector token, never the token itself.
    'token_sha256' => (string) env('SOLYX_RPG_HEALTH_TOKEN_SHA256', ''),
    // Literal directly connected private IP addresses; no forwarded identity and no CIDRs.
    'private_ips' => array_values(array_filter(array_map('trim', explode(',', (string) env('SOLYX_RPG_HEALTH_PRIVATE_IPS', ''))))),
];
