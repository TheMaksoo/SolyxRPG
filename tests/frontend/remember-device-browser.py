"""Run after the Vite build with SOLYX_CHROMIUM. All requests stay inside Playwright."""
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

public = Path(__file__).resolve().parents[2] / 'public'
manifest = json.loads((public / 'build/manifest.json').read_text())
app = manifest['resources/js/app.js']
styles = [*app.get('css', []), manifest['resources/css/app.css']['file']]
html = ('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'
        + ''.join(f'<link rel="stylesheet" href="/build/{s}">' for s in styles)
        + f'<div id="app"></div><script type="module" src="/build/{app["file"]}"></script>')


def exercise(browser, width, scheme):
    page = browser.new_page(viewport={'width': width, 'height': 844},
                            has_touch=width < 600, service_workers='block')
    submitted = []
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def respond(route):
        req = route.request
        url = urlparse(req.url)
        if url.netloc != 'game.test':
            return route.abort()
        if url.path == '/landing':
            return route.fulfill(content_type='text/html', body=html)
        if url.path.startswith('/build/assets/'):
            asset = (public / url.path.lstrip('/')).resolve()
            assert asset.is_relative_to(public / 'build/assets')
            return route.fulfill(path=asset)
        if url.path == '/api/me':
            return route.fulfill(status=401, json={})
        if url.path == '/api/auth/login':
            submitted.append(req.post_data_json)
            # Leave the form in place for a second submission. Server-side
            # credential checks and restoration are covered by the PHP tests.
            return route.fulfill(status=422, json={'message': 'Fixture response'})
        return route.fulfill(json={})

    page.route('**/*', respond)
    page.route_web_socket('**/*', lambda ws: ws.close())
    page.goto(f'{scheme}://game.test/landing')
    password = 'Fixture-only-742'
    page.locator('#auth-email').fill('player@example.test')
    page.locator('#auth-password').fill(password)
    option = page.get_by_role('checkbox', name='Keep me signed in', exact=False)
    if scheme == 'http':
        expect(option).to_have_count(0)
    else:
        expect(option).not_to_be_checked()
    for remember in ([False, True] if scheme == 'https' else [False]):
        if remember:
            option.check()
        with page.expect_response('**/api/auth/login'):
            page.locator('.landing-submit-btn').click()
        assert submitted[-1]['remember'] is remember
        assert password not in page.evaluate('JSON.stringify([localStorage,sessionStorage,location.href])')
    assert not errors, errors
    page.close()
    print('PASS login opt-in', width, scheme)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get('SOLYX_CHROMIUM'))
    for size in [1360, 390]:
        exercise(browser, size, 'https')
    exercise(browser, 390, 'http')
    browser.close()
