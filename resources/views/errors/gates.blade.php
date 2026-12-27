{{-- Standalone so failures in the game bundle, sessions or database cannot block the page. --}}
@php
    // Embed the existing public/images/solyx-icon.png so pre-rendering needs no asset server.
    $icon = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAABLFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD7blEDAQAAAACJPCwRBwUdDQnjY0kjDwsKBAPuaU1tMCNYJx1SJBtGHhb2bFDmZku3UTyxTjmqSzelSTaeRjSaRDJeKh9bKB5LIRgOBgQHAwLza0/qZ0zZX0bIWEHDVT+TQTCOPy52NCZyMiVnLSFWJhw/HBQ4GBIoEQ0ZCwjZYEfVXUW7Uj2DOSo9GxMsFA/9blHnZkvQXEPPW0OFOysyFxEXCgc21KwMAAAALXRSTlMABgrztRb68Oul98W/fEYn3dm6sJ6Si3lbIPzn4m5qYzArHLyYc2ZPPhBfVjUDh1bPAAAB/klEQVQ4y32S5XYiQRCFa5gZHIKEQDzEV26P4O7uGl1//3fYHkKysAl8P/qcPl+dWy1F68iiS6CtSMy5s1GecyVblIPjTSF7Dr6cslpD2n/nwi6/13JgNhlNZg/P5tt17XYq8/FjSWVhvtlhZaTE1QzTJavlEFFrOjvhW5sej+DZYXrzgl8rojVqaGN14iM6YbkCK7Y16e0ywVgXP3S91ESnprjd9sG9Zpnd5aLS693svxCZp1vIjpXZb1Gs4Ml55mHJ9MGyydWfDKrROLLRaB4YqRlMd4lCDk9QpgXOCtqsCKSiWbzQY25DBKxhMrD2UdYy6LA8XkkeGemCUzwjWSBzEYkJoOqGGqhtvmZjp2RwIZ55d8lcQjIFVNLc5JlV6YK389MCn+iz02EfVV4wTHCRlkh6Ao87pBdsVhc5EkhMgW8Auvx0N+w7ULLQPwJT9OpYUHUYP/ET6B+tFIRYPDJY+PtGiOgru+OVvpWCT+aCYQsFDL0C0edYBk0tSCtcJLmP1JXH+pVxrDRQtsu0wjVrARWPS7GaeJ7YQ3x+SasIFpU/wA1dG69zUo8jYZVpjYDejNqWs3M0QpmFaJ1980Q8pwXHschDbI/+Z5e5aIFsGXY02/uh398TlpV6TvObaCNfWDJm2+LlQ6XBszYiSIr9mLYQZJ5b2oY38GH7v5p4U0+CUOMcAAAAAElFTkSuQmCC';
    [$heading, $detail] = match ($status) {
        401 => ['Sign in to continue', 'You need to sign in before you can open this page.'],
        402 => ['Payment required', 'This page requires a payment. Return home to review your options.'],
        403 => ['Access denied', 'You don’t have permission to enter this part of the realm.'],
        404 => ['This trail ends here', 'We couldn’t find that page. Check the address or head back to Solyx.'],
        419 => ['Session expired', 'Open Solyx again before retrying your last action.'],
        429 => ['Too many requests', 'Give the gates a moment to clear before trying again.'],
        500 => ['Something went wrong', 'We couldn’t finish your request. Check your progress before trying again.'],
        503 => ($construction ?? false)
            ? ['The realm is under construction', 'We’re working on Solyx. Check back when the gates reopen.']
            : ['The gates are closed', 'Solyx is temporarily unavailable. Please check back soon.'],
        default => $status >= 500
            ? ['The realm is unavailable', 'Please try again later.']
            : ['Request unsuccessful', 'We couldn’t complete that request. Return home to continue.'],
    };
@endphp
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta name="referrer" content="no-referrer">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
    <link rel="icon" type="image/png" href="{{ $icon }}">
    <title>{{ $status }} · {{ $heading }} · Solyx RPG</title>
    <style>
        * { box-sizing: border-box }
        body { margin: 0; color: #f8e9ce; background: #090f18; font-family: Georgia, serif; text-align: center }
        main {
            position: relative; isolation: isolate; overflow: hidden;
            display: grid; align-content: center; justify-items: center;
            min-height: 100vh; min-height: 100svh; padding: 4vh 18px 31vh;
            background: radial-gradient(ellipse at 50% 84%, #b46b46, #454055 25%, #152334 55%, #080e18 90%);
        }
        svg { display: block; margin: auto }
        header, small { font: 600 12px/2 system-ui, sans-serif; letter-spacing: .38em; color: #ecc384 }
        header img { display: block; margin: 0 auto .7rem }
        .wordmark {
            font-size: clamp(42px, 12vw, 110px); letter-spacing: .13em;
            margin: 2vh 0 0 .13em; line-height: 1.12; text-shadow: 0 4px 25px #08111b;
        }
        small { display: block; font-size: 14px; letter-spacing: .55em }
        small::before, small::after {
            content: ""; display: inline-block; width: 48px; height: 1px;
            background: #b59363; vertical-align: middle; margin: 0 14px;
        }
        h1 { margin: 3vh 0 10px; font-weight: 400; font-size: clamp(26px, 4vw, 39px); text-wrap: balance }
        p { margin: 0; font: 16px/1.6 system-ui, sans-serif; color: #e3e2e1; max-width: 30em; text-wrap: balance }
        a {
            margin-top: 22px; padding: 12px 24px; color: #ffdfa6; border: 1px solid #c39a63;
            border-radius: 5px; font: 600 15px/1.4 system-ui, sans-serif;
            text-decoration: none; background: #111c2d;
        }
        a:hover { background: #253548 }
        a:focus-visible { outline: 3px solid #fff; outline-offset: 4px }
        .stars { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -2 }
        .valley {
            position: absolute; left: 50%; bottom: 0; transform: translateX(-50%); z-index: -1;
            width: max(100%, 137vh); height: clamp(36vh, 26.25vw, 40vh);
        }
        @media (max-height: 540px) {
            main { padding-bottom: 150px }
            .valley { height: 160px; width: max(100%, 640px) }
            .wordmark { font-size: 44px }
        }
    </style>
</head>
<body>
<main>
    @include('errors.landscape')
    <header>
        <img src="{{ $icon }}" width="40" height="40" alt="">
        ERROR {{ $status }}
    </header>
    <div class="wordmark">SOLYX</div>
    <small>RPG</small>
    <h1>{{ $heading }}</h1>
    <p>{{ $detail }}</p>
    @if ($status !== 503)
        <a href="/">Return to Solyx</a>
    @endif
</main>
</body>
</html>
