# Japan Trip Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first shared page where typing a shop name puts it on a per-city map of Japan.

**Architecture:** Static ES modules on GitHub Pages. Google Maps JS API supplies search, details, photo and the city map; a Google Sheet behind an Apps Script web app stores the list and checks the passcode. With no key configured the page runs in demo mode (Leaflet + sample places, browser-only storage).

**Tech Stack:** HTML/CSS/ES modules, no build; Google Maps JS API (Places New); Apps Script; Leaflet 1.9.4 vendored for demo mode; `node --test`; Playwright.

**Spec:** docs/superpowers/specs/2026-12-25-japan-trip-map-design.md

## Global Constraints
- Korean UI copy. Phone first (390px), usable at 1280px. Visible focus, reduced motion respected.
- Never store Google's official name, address or photo. Store placeId, the user's own label, our city/category, link, and coordinates for at most 30 days.
- Photo requested only when a card opens. Fallback is the category icon.
- Passcode checked only in Apps Script; never in public code.
- One franchise branch per city.

## Place record
`{id, placeId, name, city, category, sub, link, chain, brand, lat, lng, coordAt, addedAt}`; `category` is `food|shop|sight`; dates are ISO strings.

## Review Focus
1. Wrong passcode: clear message, typed input kept (Task 2, Task 4).
2. Same place added twice, also by two people at once: refused by the server (Task 2).
3. Storage unreachable (travelling, offline): last list still shown with a notice (Task 3).
4. `<b>`, `=formula`, `javascript:` in name or link: shown as text, link refused (Task 2, Task 4).
5. Coordinates over 29 days old: dropped by the server, fetched again by the page (Task 2, Task 3).

### Task 1: Rules (cities, categories, franchise)
**Files:** `js/cities.js`, `js/categories.js`, `js/franchise.js`, `tests/rules.test.js`
**Produces:** `CITIES`, `cityById(id)`, `nearestCity(lat,lng) -> city|null` (null beyond 60 km); `CATEGORIES`, `guessCategory({primaryType,types,typeLabel,name}) -> {category,sub}` (sub `''` if unknown); `iconFor(category,sub)`; `brandKey(name) -> string`; `findSameBrand(places,{city,brand,exceptId})`; `looksLikeChain(candidates,index)`.
- [ ] Tests: Hiroo coords -> tokyo; Dotonbori -> osaka; mid-Pacific -> null; `yakitori_restaurant` -> 야키토리; name `うどん 慎` with `japanese_restaurant` -> 우동; unknown -> sub `''`; `이치란 도톤보리점` and `이치란 난바점` share a brand; `一蘭 道頓堀店 本館` too; same brand in another city is not a conflict.
- [ ] Implement, run `node --test tests/`, commit.

### Task 2: Shared storage (Apps Script)
**Files:** `server/Code.gs`, `tests/server.test.js` (runs Code.gs in `node:vm` with fake Sheet services)
**Produces:** `GET -> {ok,places}`; `POST {action:'check'|'add'|'update'|'delete'|'coords', passcode, ...} -> {ok,place?}|{ok:false,error}`; errors `passcode|locked|duplicate|not_found|invalid|setup`.
- [ ] Tests: add+list roundtrip; wrong passcode; placeholder passcode -> `setup`; duplicate placeId; `=1+1` stored as text; `javascript:` link -> `invalid`; coords older than 29 days returned as null; 10 wrong tries -> `locked`.
- [ ] Implement, run, commit.

### Task 3: Data access
**Files:** `js/config.js`, `js/store.js`, `js/google.js`, `js/demo.js`, `tests/store.test.js`
**Produces:** `createStore({apiUrl,fetch,storage}) -> {list() -> {places,stale}, add, update, remove, check, saveCoords}`; `createGoogle(key) -> {search(q), details(placeId), location(placeId), createMap(el)}`; `createDemo()` with the same two shapes.
- [ ] Tests: fetch failure returns cached list with `stale:true`; server error code surfaces as `err.code`.
- [ ] Implement, run, commit.

### Task 4: Screens
**Files:** `index.html`, `css/style.css`, `js/app.js`, `js/japan-map.js`, `js/japan-shape.js`, `tests/e2e.cjs`
**Routes:** `#/`, `#/city/<id>`, `#/city/<id>/<placeId>`.
- [ ] E2E in demo mode: Japan map shows only cities with places; open city; filter; open card; browser back; add by name; franchise replace prompt; HTML in a name rendered as text; wrong passcode keeps input. E2E with a fake `google.maps`: photo requested only on card open; icon on photo error.
- [ ] Implement, screenshot at 390 and 1280, critique, commit.

### Task 5: Setup guide
**Files:** `README.md` (Korean, step by step: 저장소, 구글 시트, 지도 키, 하루 한도)
- [ ] Write, commit.
