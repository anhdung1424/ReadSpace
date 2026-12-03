"""Consistent error envelope for every API error.

Shape: {"error": {"code": str, "message": str, "details": dict}}
Never leaks stack traces, SQL or the existence of other users' objects.
"""

from __future__ import annotations

import logging

from django.core.exceptions import PermissionDenied
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import Http404
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger("readspace.api")

DEFAULT_MESSAGES = {
    "validation_error": "Vui lòng kiểm tra lại các trường được đánh dấu.",
    "not_found": "Không tìm thấy nội dung yêu cầu.",
    "not_authenticated": "Bạn cần đăng nhập để tiếp tục.",
    "authentication_failed": "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
    "permission_denied": "Bạn không có quyền thực hiện thao tác này.",
    "throttled": "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
    "method_not_allowed": "Phương thức không được hỗ trợ.",
    "conflict": "Thao tác xung đột với trạng thái hiện tại.",
    "server_error": "Đã có lỗi xảy ra. Vui lòng thử lại.",
}


class DomainError(exceptions.APIException):
    """Business-rule violation raised by service functions."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "domain_error"
    default_detail = "Thao tác không hợp lệ."

    def __init__(
        self,
        message: str,
        code: str = "domain_error",
        status_code: int | None = None,
        details: dict | None = None,
    ):
        super().__init__(detail=message, code=code)
        self.error_code = code
        self.details = details or {}
        if status_code is not None:
            self.status_code = status_code


class ConflictError(DomainError):
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, message: str, code: str = "conflict", details: dict | None = None):
        super().__init__(message, code=code, status_code=status.HTTP_409_CONFLICT, details=details)


def _flatten(detail):
    if isinstance(detail, dict):
        return {k: _flatten(v) for k, v in detail.items()}
    if isinstance(detail, list):
        return [str(item) if not isinstance(item, (dict, list)) else _flatten(item) for item in detail]
    return [str(detail)]


def api_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        exc = exceptions.ValidationError(
            exc.message_dict if hasattr(exc, "message_dict") else {"non_field_errors": exc.messages}
        )
    elif isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, PermissionDenied):
        exc = exceptions.PermissionDenied()

    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled API error", exc_info=exc)
        return Response(
            {"error": {"code": "server_error", "message": DEFAULT_MESSAGES["server_error"], "details": {}}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, DomainError):
        code, message, details = exc.error_code, str(exc.detail), exc.details
    elif isinstance(exc, exceptions.ValidationError):
        code = "validation_error"
        details = (
            _flatten(exc.detail)
            if isinstance(exc.detail, dict)
            else {"non_field_errors": _flatten(exc.detail)}
        )
        message = DEFAULT_MESSAGES[code]
        non_field = details.get("non_field_errors") if isinstance(details, dict) else None
        if non_field and len(details) == 1:
            message = non_field[0]
    else:
        code = getattr(exc, "default_code", "error")
        if code == "token_not_valid":
            code = "authentication_failed"
        message = DEFAULT_MESSAGES.get(
            code, str(getattr(exc, "detail", "")) or DEFAULT_MESSAGES["server_error"]
        )
        details = {}

    response.data = {"error": {"code": code, "message": message, "details": details}}
    return response
