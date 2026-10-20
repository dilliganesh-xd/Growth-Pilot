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
            logging.getLogger("ingage").exception("memory update failed")
