from redis.exceptions import RedisError
from rest_framework.throttling import ScopedRateThrottle, UserRateThrottle


class FailOpenMixin:
    # DRF's throttles keep their counters in the cache (Redis). If Redis is down, the cache call
    # raises an error and every request would become a 500, even login.
    # So if Redis fails we let the request through: no rate limiting for a while is better than no app.
    def allow_request(self, request, view):
        try:
            return super().allow_request(request, view)
        except RedisError:
            return True


class SafeUserRateThrottle(FailOpenMixin, UserRateThrottle):
    # The default throttle for every view: a per-user rate (the "user" rate in settings).
    pass


class SafeScopedRateThrottle(FailOpenMixin, ScopedRateThrottle):
    # For views that set throttle_scope: the rate comes from the view's scope (e.g. "auth").
    pass
