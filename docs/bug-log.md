# DwellTrack Bug Log

A record of every bug I hit while building DwellTrack: what I saw, why it happened, how I fixed it, and what I learned.
Newest entries go at the bottom of each section. Use the template at the end for new bugs.

**Legend:** 🔴 crash/500 · 🟠 security · 🟡 wrong behavior · 🔵 setup/tooling

---

## Phase 1: Setup and environment (Dec 11–12)

### 1. 🔵 Docker commands fail immediately
- **Symptom:** `docker compose` errors saying it can't connect to the Docker daemon.
- **Cause:** Docker Desktop wasn't running.
- **Fix:** Open Docker Desktop and wait until it says "running".
- **Lesson:** Docker commands need the Docker engine running in the background.

### 2. 🔴 `KeyError: 'REDIS_URL'`
- **Symptom:** Django crashed on startup.
- **Cause:** In `.env`, the Redis URL was on the `POSTGRES_HOST` line, and there was no `REDIS_URL` line at all.
- **Fix:** `POSTGRES_HOST=db` and a separate `REDIS_URL=redis://redis:6379/0`.
- **Lesson:** `os.environ['X']` crashes if X is missing (on purpose: fail fast). Inside Docker, hosts are service names (`db`, `redis`), not `localhost`.

### 3. 🔵 `Dependency on app with no migrations: accounts`
- **Symptom:** `migrate` failed.
- **Cause:** Ran `migrate` before `makemigrations`.
- **Fix:** `makemigrations accounts properties`, then `migrate`.
- **Lesson:** `makemigrations` writes the plan, `migrate` builds the tables. Plan first.

---

## Phase 2: Models, hand-typed (Dec 12–13)

### 4. 🔴 `SyntaxError` in `properties/models.py`
- **Cause:** Missing comma after `Property` inside a `ForeignKey(...)`.
- **Fix:** Added the comma.
- **Lesson:** Read the line Python points to, and the line just above it.

### 5. 🔴 `LookupError: App 'accounts' doesn't have a 'User' model`
- **Cause:** I wrote `def User` instead of `class User`, and it was indented inside `UserManager`.
- **Fix:** Changed it to `class User(AbstractUser)` and moved it back to the left margin.
- **Lesson:** In Python, indentation decides what belongs to what.

### 6. 🔴 `NameError: UserManager` / `NameError: Role`
- **Cause:** The fields were still indented inside the `Role` class, so Python couldn't find them where Django expected.
- **Fix:** Dedented the fields so they belong to `User`, not `Role`.
- **Lesson:** Same as #5: indentation is structure.

### 7. 🔴 Several small typos
- `"is_staff, True"` (quote in the wrong place), missing commas in `TextChoices`, `landord`, `model.EmailField` (should be `models`), `"properties.property"` (should be `"properties.Property"`).
- **Lesson:** Slow down and reread each line before saving. Model names are capitalized in string references.

### 8. 🔴 `fields.E009` on `status`
- **Cause:** `max_length` was too small. `"in_progress"` is 11 characters.
- **Fix:** Set `max_length=12`. *(I fixed this one myself.)*
- **Lesson:** A CharField's max_length must fit the longest choice value.

### 9. 🔴 Hidden runtime bugs in `properties/models.py` (found by Claude Code during auth work)
- `secret.token_hex` → `secrets.token_hex` (the module is `secrets`)
- `generate_property_code` → `generate_property_code()` (without `()` it stores the function itself, not a code)
- `{self,city}` → `{self.city}` (comma instead of dot)
- Field `Priority` → `priority` (field names are lowercase; needed a rename migration, answered **y** to "Did you rename?")
- **Why `manage.py check` missed them:** these only break when the code **runs** (e.g. saving a property). Check only loads files.
- **Lesson:** Passing `check` doesn't mean the code works. Tests and Postman do.

---

## Phase 3: Auth API (Dec 14)

### 10. 🔴 Syntax error: `.lower(/m)`
- **Cause:** A stray keystroke while typing `.lower()` in `create_user`.
- **Fix:** `email = self.normalize_email(email).lower()`
- **Lesson:** Check the bottom bar error count before telling Claude Code "fixed".

### 11. 🟠 Mixed-case emails could lock an account out
- **Cause:** `normalize_email()` only lowercases the **domain** (`Maria@Example.com` → `Maria@example.com`), but login lowercased the whole email.
- **Fix:** `.lower()` on the whole email in `create_user`, plus a test.
- **Lesson:** Library helpers don't always do what their name suggests. Read what they actually do.

### 12. 🔴 Logout returned 500 on a JSON list body (`[]`)
- **Cause:** `request.data.get(...)` crashes when the body is a list, not an object.
- **Fix:** Return 400 for non-object bodies.
- **Lesson:** Never trust the shape of user input.

### 13. 🟡 PATCH `/me/` allowed blank names / weaker password checks than register
- **Fix:** The same validation rules on both serializers.
- **Lesson:** The same data should get the same rules everywhere it enters.

---

## Phase 4: Postman testing (Dec 14–16)

### 14. 🔵 Postman: various "it doesn't work" moments
| Symptom | Cause | Fix |
|---|---|---|
| `Invalid protocol: ttp:` | Typo in the URL | `http://` |
| `Invalid character in header` | Token pasted **with quotes** | Paste only `eyJ...`, no `"` |
| 401 on logout | Request was in the **myFlix** collection and inherited its old token | Separate `dwelltrack` collection, Bearer token set explicitly |
| `Token is expired` | Access tokens last 30 min | Log in again or use `/token/refresh/` |
| 200 `[]` instead of 201 | Method was **GET**, not POST (GET ignores the body) | Switch to POST |
| 404 on my own property | I was using **landlord2's** token | Use landlord1's token (check with `GET /me/`) |
| `socket hang up` | The Django server had crashed earlier | `docker compose restart backend` |
- **Lesson:** When a request fails, ask: right method? right URL? **whose token?**

---

## Phase 5: Property and MaintenanceRequest endpoints, hand-written (Dec 15–16)

### 15. 🔴 `ImportError: cannot import name 'PropertyViewSet'`
- **Cause:** I named the class `PropertyViewset` (lowercase s).
- **Fix:** `PropertyViewSet`.
- **Lesson:** Python is case-sensitive. Read the last line of the error; Python even suggested the right name.

### 16. 🟡 Missing comma in a list of strings
- **Cause:** `"priority"` `"id"` with no comma → Python silently glues them into `"priorityid"`.
- **Fix:** Added the comma. *(I found it myself.)*
- **Lesson:** No error at all, which makes this one dangerous.

### 17. 🔴 Wrong fields in `MaintenanceRequestViewSet`
- `filter(owner=...)`: MaintenanceRequest has no `owner`. Use `property__owner=user` (follow the link with `__`).
- `self.request.role`: role belongs to the **user**: `self.request.user.role`.
- **Lesson:** Filters use the field names on the model you're querying. `__` follows a ForeignKey.

### 18. 🔴 `NameError: name 'user' is not defined` → 500 on POST
- **Cause:** `user` was created inside `get_queryset`, but used inside `perform_create`.
- **Fix:** `user = self.request.user` at the top of `perform_create`.
- **Why `check` missed it:** it only appears when that method runs.
- **Lesson:** **Scope:** variables only exist inside the method where they're created.

### 19. 🔴 Server down after editing `urls.py`
- **Cause:** I saved a half-typed line (`"MaintenanceRequesr"` in quotes, no basename); Django reloaded, crashed and stayed down.
- **Fix:** Finished the line, then `docker compose restart backend`.
- **Lesson:** Save when a line is finished. The dev server stops on startup errors and needs a restart.

---

## Phase 6: Permissions (Dec 16)

### 20. 🔴 Landlord creating a request → 500
- **Cause:** Landlords have no `property`, so `property=None` hit a NOT NULL column (IntegrityError).
- **Fix:** A permission class returns 403 before `perform_create` runs.
- **Lesson:** Block the wrong role early with a clear error instead of crashing later.

### 21. 🟠 Tenant could create a request with `"status": "resolved"` (caught by tests)
- **Cause:** `has_object_permission` only runs on **existing** objects (GET one / PATCH / DELETE). On create there's no object yet, so the "tenants can't set status" check never ran.
- **Fix:** Force `status=open` in `perform_create`, like `submitted_by` and `property`.
- **Lesson:** Fields the server controls must be set by the server on create (or be read-only), not left to object permissions.

### 22. 🟠 Password could be changed without the current password
- **Fix:** PATCH `/me/` requires `current_password` when changing the password, plus tests.
- **Lesson:** Protect against someone using an unlocked, logged-in device.

### 23. 🔴 `?property=²` → 500 (caught by the api-reviewer agent)
- **Symptom:** `GET /api/maintenance-requests/?property=²` raised `ValueError: Field 'id' expected a number but got '²'` (a 500 in production). My new test reproduced it before the fix.
- **Cause:** `"²".isdigit()` is **True** in Python (Unicode superscript), and then Django crashed converting it to an id.
- **Fix:** `isdecimal()`, which only accepts 0–9, plus a test for `²`, `-1`, `1.5` and huge numbers.
- **Lesson:** Validate input with the strictest check that fits.

---

## Phase 7: Frontend (Dec 16)

### 24. 🟡 CORS would have blocked every browser request
- **Cause:** `corsheaders` was installed, but `CorsMiddleware` wasn't in `MIDDLEWARE` and `CORS_ALLOWED_ORIGINS` was missing.
- **Fix:** Added the middleware (above `CommonMiddleware`) and allowed `localhost:5173`.
- **Lesson:** The browser blocks calls to a different port unless the server allows it. Postman doesn't care, which is why it worked there.

---

## Phase 8: CI (Dec 16)

### 25. 🔵 CI failed with `429 Too Many Requests` pulling `postgres`
- **Symptom:** CI failed at the **"Initialize containers"** step with Docker Hub `429 Too Many Requests`.
- **Cause:** Docker Hub rate-limits image pulls, and GitHub's shared machines hit that limit often. It wasn't my code.
- **Fix:** Pulled the images from the AWS public mirror: `public.ecr.aws/docker/library/postgres:16` and `public.ecr.aws/docker/library/redis:7`.
- **Lesson:** Read which step failed (a failure in "Initialize containers" happens before any of my code runs). Re-running a job repeats the old commit; only a push tests the new code.

---

## Phase 9: External APIs, Census and HUD (Dec 16)

### 26. 🔴 Redis down would have caused a 500 on fair-market-rent (caught by the api-reviewer agent)
- **Symptom:** Not seen at runtime. The reviewer found it by reading the code: `docs/api.md` promises a 200 (never a 500) when something outside is down, but if Redis was down, `cache.get` raised a Redis connection error and the landlord would have seen a 500.
- **Cause:** The view only caught `ExternalAPIError`. A Redis error is a different exception type, so it escaped. I had thought of Census and HUD being down, but not the cache itself.
- **Fix:** Two small helpers, `_cache_get` and `_cache_set`, catch `RedisError`. A failed read counts as a cache miss (call HUD); a failed write is skipped. Tests patch the cache to raise.
- **Lesson:** Every dependency can fail, including the one that exists to make things faster. A cache failing should make the app slower, not break it. Catch the specific error (`RedisError`), not a bare `Exception`, so real bugs still show up.

### 27. 🔴 `NaN` or non-dict data from HUD would have caused a 500 (caught by the api-reviewer agent)
- **Symptom:** Not seen at runtime; found in review. If HUD sent a rent of `NaN` or `Infinity`, `money()` would crash on `.quantize()` with `InvalidOperation`. A list item that wasn't a dict would crash with `AttributeError` or `TypeError`.
- **Cause:** `Decimal("NaN")` is a valid Decimal, so my `except InvalidOperation` around the conversion never fired. The crash came later, in the view. I also trusted the shape of HUD's list, and I cached it before checking it, so one bad answer could have stayed in Redis for 7 days.
- **Fix:** Check every entry is a dict before caching, reject non-finite rents with `is_finite()`, and return the `message` response (200) instead of crashing. Tests cover `NaN`, `Infinity`, `None`, text and non-dict entries.
- **Lesson:** Outside data is user input. Validate its shape before using or caching it, and remember "parses without error" is not the same as "valid".

---

## Phase 10: Production setup (Dec 17)

### 28. 🟡 `CORS_ALLOWED_ORIGINS` env var was silently ignored (found while planning the production setup)
- **Symptom:** Not seen at runtime. Setting `CORS_ALLOWED_ORIGINS` in `.env` changed nothing; Django always allowed only `localhost:5173` and `127.0.0.1:5173`.
- **Cause:** `settings.py` assigned `CORS_ALLOWED_ORIGINS` twice: first from the env var with `env_list(...)`, then lower in the file as a hard-coded list (left over from the frontend phase). Python runs the file top to bottom, so the second assignment won.
- **Fix:** Deleted the hard-coded block. The `env_list` version (default `http://localhost:5173`) is now the only one.
- **Lesson:** A settings file is just Python: the last assignment wins. When a setting "doesn't change", search the file for the name to check it isn't set twice.

---

## Phase 11: Deploy and HTTPS (Dec 18)

### 29. 🔵 Chrome showed `ERR_TIMED_OUT` for the new DuckDNS domain, but the raw IP worked
- **Symptom:** Opening the DuckDNS domain in Chrome gave `ERR_TIMED_OUT`, while `http://<ip>` loaded the app fine.
- **Cause:** Two browser-side things at once, not a code bug. (1) A stale DNS cache still held an old answer for the domain. (2) Chrome's HTTPS-first mode quietly upgraded the request to `https://`, and nothing was listening on port 443 yet, so the connection hung until it timed out.
- **Fix:** Used `curl` and `nslookup` from the terminal to separate "browser problem" from "network problem". Cleared the host cache, typed `http://` explicitly, then added HTTPS so port 443 answers for real.
- **Lesson:** When the browser fails but the raw IP works, test outside the browser first. `nslookup` checks DNS, `curl` checks the server; if both are fine, the problem is the browser (cache or automatic HTTPS upgrade).

### 30. 🟡 Property-code copy button failed on `http://<ip>`
- **Symptom:** The button that copies the property code didn't work when the site was opened over plain HTTP by IP address.
- **Cause:** `navigator.clipboard` only exists in a **secure context**: HTTPS, or `localhost` (which browsers treat as secure). Over plain `http://<ip>` the browser hides it, so the copy call failed.
- **Fix:** Enabled HTTPS. No code change.
- **Lesson:** Some browser features (clipboard, geolocation, service workers) are HTTPS-only. "Works on localhost" doesn't prove it works in production, because localhost gets special treatment.

### 31. 🔵 Placeholder `<your-domain>` typed literally into a command
- **Symptom:** A command copied from instructions failed in zsh before it ever ran.
- **Cause:** I pasted the command with the placeholder `<your-domain>` still in it. In the shell, `<` and `>` are redirects (read input from a file / write output to a file), so zsh tried to treat `your-domain` as a file instead of passing my domain to the command.
- **Fix:** Replaced the placeholder with the real domain and ran it again.
- **Lesson:** Replace every placeholder (`<...>`, `YOUR_...`, `example.com`) before pressing Enter. `>` is especially risky: it can create or overwrite a file.

---

## Security incidents

### S1. 🟠 Secrets visible in screenshots
- **What:** The Django secret key (twice) and part of the HUD token showed up in screenshots.
- **Fix:** HUD token revoked and replaced (Dec 16). A new Django secret key gets generated for production on deploy day.
- **Lesson:** If a secret is exposed, rotate it; don't guess whether anyone saw it. Never screenshot `.env`. Use Cmd+K to clear the terminal before screenshots.

---

## Process lessons

- **Run `git status` alone and read it** before `git add`. Once I pasted all four commands at once.
- **Read errors from the bottom up.** The last line says what, the line above says where.
- **Terminal output is history.** Old errors stay on screen; press Cmd+K before re-running.
- **`manage.py check` ≠ working code.** Runtime bugs only show up when the code runs (tests, Postman).

---

## Template for new bugs

```
### N. [emoji] Short title
- **Symptom:** what I saw (error message, status code)
- **Cause:** why it happened
- **Fix:** what changed
- **Lesson:** what I'll remember
```
