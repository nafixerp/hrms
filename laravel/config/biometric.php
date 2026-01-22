<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Biometric Authentication Configuration
    |--------------------------------------------------------------------------
    |
    | This file contains all the configuration options for biometric
    | authentication in the HRMS system.
    |
    */

    'enabled' => env('BIOMETRIC_ENABLED', true),

    'encryption' => [
        'key' => env('BIOMETRIC_ENCRYPTION_KEY'),
        'algorithm' => 'aes-256-cbc',
    ],

    'matching' => [
        'min_match_score' => env('BIOMETRIC_MIN_MATCH_SCORE', 85),
        'false_accept_rate' => 0.01,
        'false_reject_rate' => 0.05,
    ],

    'security' => [
        'max_login_attempts' => env('BIOMETRIC_MAX_LOGIN_ATTEMPTS', 3),
        'lockout_duration' => env('BIOMETRIC_LOCKOUT_DURATION', 30), // minutes
        'enable_liveness_detection' => env('BIOMETRIC_ENABLE_LIVENESS_DETECTION', true),
        'session_timeout' => 480, // minutes (8 hours)
    ],

    'enrollment' => [
        'min_quality_score' => 70,
        'require_multiple_samples' => true,
        'template_expiry_days' => env('BIOMETRIC_TEMPLATE_EXPIRY_DAYS', 365),
    ],

    'supported_types' => [
        'fingerprint',
        'face_recognition',
        'iris_scan',
        'palm_vein',
    ],

    'finger_positions' => [
        'left_thumb',
        'left_index',
        'left_middle',
        'left_ring',
        'left_little',
        'right_thumb',
        'right_index',
        'right_middle',
        'right_ring',
        'right_little',
    ],

    'access_levels' => [
        'full',
        'attendance_only',
        'restricted',
        'custom',
    ],

];
