<?php
// Copy this file to _config.php on the production server and fill in real values.
// _config.php is gitignored so secrets never enter the repo.

return [
    // ─── Database ─────────────────────────────────────────────────────────
    // The cPanel-prefixed MySQL DB name and user (the prefix is fixed by the host).
    'db_host'     => 'localhost',
    'db_name'     => 'fogorvosa_arcade',
    'db_user'     => 'fogorvosa_arcade',
    'db_pass'     => 'CHANGE_ME',
    'db_charset'  => 'utf8mb4',

    // Table name. Must keep the fogorvosa_ prefix per host policy.
    'table_scores' => 'fogorvosa_arcade_scores',

    // ─── Security ─────────────────────────────────────────────────────────
    // Shared secret the frontend sends in the X-API-Key header on POST.
    // Generate with: php -r "echo bin2hex(random_bytes(24));"
    'api_key' => 'CHANGE_ME_TO_A_LONG_RANDOM_STRING',

    // CORS — list every origin that should be able to POST/GET.
    // Add http://localhost:5173 only while testing locally.
    'allowed_origins' => [
        'https://dulzoltan.hu',
        'https://www.dulzoltan.hu',
        // Previous host, kept while old links and caches still point there.
        'https://drdul.hu',
        'https://www.drdul.hu',
    ],

    // ─── Anti-spam ────────────────────────────────────────────────────────
    // Max submissions per IP per hour. Naive bots get bounced; humans never hit it.
    'rate_limit_per_hour' => 30,

    // Set to true ONLY if the API runs behind a reverse proxy/CDN that sets
    // X-Forwarded-For. Otherwise the header is ignored (it can be spoofed).
    'trust_proxy' => false,

    // Per-game maximum reasonable score. Anything above is rejected as spam.
    // Tune these if a real player ever gets close.
    'max_score' => [
        'tetris' => 9999999,
        'snake'  => 10000,
        '2048'   => 9999999,
        'pacman' => 999999, // several levels × ~2,600 dots + ghost chains easily exceed 10k
        'breakout' => 999999, // endless level loop with a growing multiplier
        'invaders' => 999999, // endless waves; the 1978 cabinet rolled over at 9,999
        'nutsort'  => 10800,  // 20 fixed levels, 100 × nut types each, solved at par
        'holdem'   => 5000,   // tournament: base by difficulty (max 5000) × finishing-place share
        'minesweeper' => 12000, // classic max 6000 (Expert on par, 300 s); time attack 150 per board, capped at 12000
        'solitaire'   => 4000,  // Spider four suits won on par without undo
        'ulti'        => 30000, // ten-deal session: net units × 50 × difficulty factor, capped
        'snapszer'    => 5000,  // match: (unit lead × 100 + 500 for the win) × difficulty factor, capped
        'dama'        => 1500,  // hard International (10×10) win without losing a piece: 500 × 2 × 1.5
        'sudoku'      => 4000,  // Expert solved on par (40 min) without mistakes or hints
        'nonogram'    => 3000,  // 20×20 picture solved on par (15 min) without mistakes or hints
        'reversi'     => 1500,  // hard 64–0 win: the arcade cap
        'mahjong'     => 3000,  // game-wide cap of the Mahjong score (cleared board, pairs minus penalties)
        'wordguess'   => 5000,  // run-wide cap of the Word guess score (streak-scored words, 120 per first-try word, ×3 at the streak)
        'mill'        => 1500,  // hard win keeping all nine pieces: 500 × 2 × 1.5, the arcade cap
        'dicepoker'   => 1000,  // vs the AI: sheet total (max 315) + win bonus (hard +300), capped at 1000
        'missiledefense' => 999999, // endless waves, multiplier up to ×6: the arcade cap
        // Duel games score one round with duelRoundScore(): max 2 × 500.
        'gomoku'    => 1000,
        'tictactoe' => 1000,
        'connect4'  => 1000,
    ],

    // Nickname constraints.
    'nick_min' => 1,
    'nick_max' => 32,

    // ─── Misc ─────────────────────────────────────────────────────────────
    // Top-N for leaderboard endpoint.
    'leaderboard_limit' => 10,
];
