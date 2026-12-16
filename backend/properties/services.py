"""Calls to outside APIs (US Census Geocoder, HUD Fair Market Rents).

Views never talk to these APIs directly; they call the functions here.
"""

from decimal import Decimal, InvalidOperation

import requests
from django.conf import settings
from django.core.cache import cache

CENSUS_URL = "https://geocoding.geo.census.gov/geocoder/geographies/address"

# Give up on an outside server after 5 seconds so a slow one can't freeze our request.
TIMEOUT_SECONDS = 5


class ExternalAPIError(Exception):
    """Census or HUD couldn't give us a usable answer (down, slow, or a reply we don't understand)."""


def geocode_county(address, city, state, zip_code):
    """Return the 5-digit county code (state + county, like "17031") for an address.

    Returns None if Census answers but can't find the address.
    Raises ExternalAPIError if Census is down, slow, or sends something unexpected.
    """
    params = {
        "street": address,
        "city": city,
        "state": state,
        "zip": zip_code,
        "benchmark": "Public_AR_Current",
        "vintage": "Current_Current",
        "format": "json",
    }
    try:
        response = requests.get(CENSUS_URL, params=params, timeout=TIMEOUT_SECONDS)
        response.raise_for_status()  # turns a 4xx/5xx reply into an exception
        matches = response.json()["result"]["addressMatches"]
    except (requests.RequestException, ValueError, KeyError, TypeError) as exc:
        # RequestException: timeout, no connection, bad status. ValueError: reply isn't JSON.
        # KeyError/TypeError: JSON isn't shaped the way we expect.
        # "from exc" keeps the original error attached, so the traceback shows both.
        raise ExternalAPIError("The Census geocoder is unavailable.") from exc

    # Census answers 200 with an empty list when it can't find the address.
    if not matches:
        return None

    try:
        return matches[0]["geographies"]["Counties"][0]["GEOID"]
    except (KeyError, IndexError, TypeError) as exc:
        raise ExternalAPIError("The Census geocoder sent an unexpected answer.") from exc


# ---------------------------------------------------------------------------
# HUD Fair Market Rents
# ---------------------------------------------------------------------------

HUD_URL = "https://www.huduser.gov/hudapi/public/fmr/data/{entity_id}"

# FMR changes once a year, so keep a county's answer for 7 days.
HUD_CACHE_SECONDS = 7 * 24 * 60 * 60

# Position = number of bedrooms. 4 or more bedrooms use the last one.
BEDROOM_KEYS = ["Efficiency", "One-Bedroom", "Two-Bedroom", "Three-Bedroom", "Four-Bedroom"]


def _fetch_hud_entries(county_code):
    """Ask HUD for one county. Returns a list of entries (one per zip code, plus "MSA level").

    Security: the token is only ever placed in the request headers. Error messages below are
    fixed text and never include the headers, and this module does no logging.
    """
    if not settings.HUD_API_TOKEN:
        raise ExternalAPIError("HUD fair market rent is not configured.")

    # HUD wants the 5-digit county code followed by 99999 (10 digits in all).
    url = HUD_URL.format(entity_id=county_code + "99999")
    headers = {"Authorization": f"Bearer {settings.HUD_API_TOKEN}"}
    try:
        response = requests.get(url, headers=headers, timeout=TIMEOUT_SECONDS)
        response.raise_for_status()
        basicdata = response.json()["data"]["basicdata"]
    except (requests.RequestException, ValueError, KeyError, TypeError) as exc:
        raise ExternalAPIError("HUD fair market rent data is unavailable.") from exc

    # Some counties send a list (one entry per zip code); others send a single object.
    if isinstance(basicdata, dict):
        basicdata = [basicdata]
    if not isinstance(basicdata, list) or not basicdata:
        raise ExternalAPIError("HUD sent an unexpected answer.")
    return basicdata


def _pick_entry(entries, zip_code):
    """Choose the entry for this zip code, else the "MSA level" one, else the only one."""
    for entry in entries:
        if str(entry.get("zip_code")) == zip_code:
            return entry
    for entry in entries:
        if entry.get("zip_code") == "MSA level":
            return entry
    if len(entries) == 1:
        return entries[0]
    raise ExternalAPIError("HUD sent no fair market rent for this area.")


def get_fair_market_rent(county_code, zip_code, num_bedrooms):
    """Return (fair_market_rent, area_used). area_used is the zip code or "MSA level".

    The cache is per county: one HUD call serves every property in that county.
    Raises ExternalAPIError if HUD is unavailable or sends something unexpected.
    """
    key = f"hud_fmr:{county_code}"
    entries = cache.get(key)  # None means "not cached yet"
    if entries is None:
        entries = _fetch_hud_entries(county_code)  # raises on failure, so failures are never cached
        cache.set(key, entries, HUD_CACHE_SECONDS)

    entry = _pick_entry(entries, zip_code)
    bedroom_key = BEDROOM_KEYS[min(num_bedrooms, 4)]
    try:
        # HUD sends numbers; go through str() so Decimal doesn't copy float rounding noise.
        rent = Decimal(str(entry[bedroom_key]))
    except (KeyError, InvalidOperation) as exc:
        raise ExternalAPIError("HUD sent an unexpected answer.") from exc
    # A one-object response has no zip_code, and is a metro-level figure.
    return rent, entry.get("zip_code", "MSA level")
