from celery import shared_task
from django.contrib.auth import get_user_model


@shared_task(ignore_result=True)
def refresh_memory(user_id):
    from . import llm
    user = get_user_model().objects.filter(pk=user_id).first()
    if user is not None:
        try:
            llm.update_memory(user)
        except Exception:  # noqa: BLE001 - memory is best effort
            import logging
            logging.getLogger("growthpilot").exception("memory update failed")


@shared_task(ignore_result=True)
def make_background(job_id):
    from . import images
    from .models import ImageJob
    job = ImageJob.objects.filter(pk=job_id, status="queued").first()
    if job is not None:
        images.make(job)
