from celery import shared_task


@shared_task(ignore_result=True)
def make_studio(job_id):
    from . import studio
    from .models import StudioJob
    job = StudioJob.objects.filter(pk=job_id, status="queued").first()
    if job is not None:
        studio.run(job)
