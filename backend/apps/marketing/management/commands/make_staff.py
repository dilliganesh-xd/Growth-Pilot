"""Gives a team member access to the ops page (/ops) and MCP keys:

    python manage.py make_staff 98765xxxxx          (the mobile number they sign in with)
    python manage.py make_staff 98765xxxxx --remove
"""
from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User


class Command(BaseCommand):
    help = "Mark a user as Growth Pilot staff (ops page and MCP keys)"

    def add_arguments(self, parser):
        parser.add_argument("phone")
        parser.add_argument("--remove", action="store_true")

    def handle(self, *args, phone, remove=False, **opts):
        user = User.objects.filter(phone=phone[-10:]).first()
        if user is None:
            raise CommandError("No user with that mobile number. Sign in once in the app first.")
        user.is_staff = not remove
        user.save(update_fields=["is_staff"])
        self.stdout.write(f"{user.first_name or user.phone} is {'no longer ' if remove else ''}staff.")
