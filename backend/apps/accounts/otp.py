"""OTP delivery. Console in development, MSG91 in production."""
import json
import logging
import urllib.request

from django.conf import settings

log = logging.getLogger("growthpilot")


def send_otp(phone, code):
    if settings.OTP_PROVIDER == "msg91":
        _send_msg91(phone, code)
    else:
        log.info("OTP for %s is %s", phone, code)


def _send_msg91(phone, code):
    body = json.dumps({"template_id": settings.MSG91_TEMPLATE_ID, "mobile": f"91{phone}", "otp": code}).encode()
    req = urllib.request.Request(
        "https://control.msg91.com/api/v5/otp", data=body, method="POST",
        headers={"authkey": settings.MSG91_AUTH_KEY, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310 - fixed https URL
        if resp.status >= 400:
            raise RuntimeError(f"MSG91 returned {resp.status}")
