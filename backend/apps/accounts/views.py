"""Authentication endpoints.

Access token: returned in JSON, kept in memory by the SPA.
Refresh token: HttpOnly cookie scoped to /api/v1/auth/, rotated on every use
and blacklisted on rotation/logout. It is never returned in JSON.

CSRF: refresh/logout are cookie-authenticated, so they require the custom
`X-Requested-With: ReadSpace` header. Browsers cannot attach custom headers
cross-origin without a CORS preflight, and CORS is an explicit allowlist, so a
third-party site cannot trigger these requests with the user's cookie.
"""

import time

from django.conf import settings
from django.contrib.auth import authenticate
from django.core.cache import cache
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenBackendError, TokenError
from rest_framework_simplejwt.state import token_backend
from rest_framework_simplejwt.tokens import RefreshToken

from apps.core.exceptions import DomainError

from .cookies import clear_refresh_cookie, set_refresh_cookie
from .models import User
from .serializers import AuthResponseSerializer, LoginSerializer, RegisterSerializer, UserSerializer

CSRF_HEADER = "HTTP_X_REQUESTED_WITH"
CSRF_HEADER_VALUE = "ReadSpace"


ROTATION_GRACE_SECONDS = 30


def _grace_key(jti: str) -> str:
    return f"auth:rotated:{jti}"


def _logout_key(user_id) -> str:
    return f"auth:logout:{user_id}"


def _decode_refresh(raw: str):
    """Return (user_id, token). `token` is None when accepted via the grace window.

    A refresh token is valid if it passes signature/expiry/blacklist checks, or if it
    was rotated less than ROTATION_GRACE_SECONDS ago and the user hasn't logged out
    since. Signature and expiry are always verified.
    """
    try:
        token = RefreshToken(raw)
        return token["user_id"], token
    except (TokenError, KeyError):
        pass
    try:
        payload = token_backend.decode(raw, verify=True)
    except TokenBackendError:
        return None, None
    if payload.get("token_type") != "refresh" or not cache.get(_grace_key(payload.get("jti", ""))):
        return None, None
    logged_out_at = cache.get(_logout_key(payload.get("user_id")))
    if logged_out_at and payload.get("iat", 0) <= logged_out_at:
        return None, None
    return payload.get("user_id"), None


def _require_csrf_header(request) -> None:
    if request.META.get(CSRF_HEADER) != CSRF_HEADER_VALUE:
        raise DomainError("Yêu cầu không hợp lệ.", code="csrf_failed", status_code=status.HTTP_403_FORBIDDEN)


def _auth_response(user: User, status_code=status.HTTP_200_OK) -> Response:
    refresh = RefreshToken.for_user(user)
    response = Response(
        {"access": str(refresh.access_token), "user": UserSerializer(user).data}, status=status_code
    )
    set_refresh_cookie(response, str(refresh))
    return response


def _session_expired() -> Response:
    response = Response(
        {"error": {"code": "session_expired", "message": "Phiên đăng nhập đã hết hạn.", "details": {}}},
        status=status.HTTP_401_UNAUTHORIZED,
    )
    clear_refresh_cookie(response)
    return response


class RegisterView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(tags=["auth"], request=RegisterSerializer, responses={201: AuthResponseSerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return _auth_response(user, status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(
        tags=["auth"],
        request=LoginSerializer,
        responses={200: AuthResponseSerializer, 401: OpenApiResponse(description="Invalid credentials")},
    )
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=serializer.validated_data["email"].strip().lower(),
            password=serializer.validated_data["password"],
        )
        if user is None or not user.is_active:
            raise DomainError(
                "Email hoặc mật khẩu không đúng.",
                code="invalid_credentials",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        return _auth_response(user)


class RefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["auth"], request=None, responses={200: AuthResponseSerializer, 204: None})
    def post(self, request):
        _require_csrf_header(request)
        raw = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if not raw:
            # A guest has no session to restore: that's the normal case on every public page,
            # not an error (a 401 here put a red line in every visitor's console).
            return Response(status=status.HTTP_204_NO_CONTENT)
        user_id, token = _decode_refresh(raw)
        user = User.objects.filter(id=user_id, is_active=True).first() if user_id else None
        if user is None:
            return _session_expired()
        if token is not None:
            token.blacklist()  # rotation: the old refresh token is now unusable…
            # …except for a short grace window, in case the browser never received
            # the new cookie (page reloaded/closed while this response was in flight).
            cache.set(_grace_key(token["jti"]), True, ROTATION_GRACE_SECONDS)
        return _auth_response(user)


class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["auth"], request=None, responses={204: None})
    def post(self, request):
        _require_csrf_header(request)
        raw = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if raw:
            user_id, token = _decode_refresh(raw)
            if token is not None:
                token.blacklist()
            if user_id:
                # Close the rotation grace window for every token issued before now.
                cache.set(_logout_key(user_id), int(time.time()), ROTATION_GRACE_SECONDS * 2)
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_refresh_cookie(response)
        return response


@extend_schema(tags=["users"])
class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user
