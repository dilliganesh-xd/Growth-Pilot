"""Shared API helpers: one error shape the frontend can rely on."""
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.views import exception_handler as drf_handler


class AppError(APIException):
    """An error with a stable machine code the frontend can translate."""

    status_code = status.HTTP_400_BAD_REQUEST

    def __init__(self, code, message="", status_code=None, **extra):
        self.code = code
        self.extra = extra
        if status_code:
            self.status_code = status_code
        super().__init__(detail=message or code)


def exception_handler(exc, context):
    response = drf_handler(exc, context)
    if response is None:
        return None
    if isinstance(exc, AppError):
        response.data = {"error": {"code": exc.code, "message": str(exc.detail), **exc.extra}}
    else:
        code = getattr(exc, "default_code", "error")
        data = response.data
        message = data.get("detail") if isinstance(data, dict) and "detail" in data else "Please check the details and try again."
        response.data = {"error": {"code": code, "message": str(message), "fields": data if isinstance(data, dict) and "detail" not in data else {}}}
    return response
