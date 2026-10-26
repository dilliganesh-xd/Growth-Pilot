"""The owner's own weekly numbers (from the check-in). Campaigns and the monthly review read them."""
import datetime

from django.utils import timezone

from .models import WeekResult

MONTHS = {
    "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    "ta": ["ஜன", "பிப்", "மார்", "ஏப்", "மே", "ஜூன்", "ஜூலை", "ஆக", "செப்", "அக்", "நவ", "டிச"],
    "hi": ["जन", "फ़र", "मार्च", "अप्रै", "मई", "जून", "जुला", "अग", "सित", "अक्टू", "नव", "दिस"],
}


def monday(day=None):
    day = day or timezone.localdate()
    return day - datetime.timedelta(days=day.weekday())


def short_date(day):
    return {lang: f"{day.day} {MONTHS[lang][day.month - 1]}" for lang in MONTHS}


def numbers_row(res):
    return {"enquiries": res.enquiries, "sales": res.sales, "repeat_customers": res.repeat_customers} if res else None


def save_numbers(user, data):
    """The weekly check-in's 3 numbers for the last 7 days. Blank answers stay blank."""
    def num(k):
        v = data.get(k)
        if v in (None, ""):
            return None
        try:
            return max(0, min(int(v), 100000))
        except (TypeError, ValueError):
            return None

    res, _ = WeekResult.objects.update_or_create(user=user, week_start=monday(), defaults={
        "enquiries": num("enquiries"), "sales": num("sales"), "repeat_customers": num("repeat_customers")})
    return res
