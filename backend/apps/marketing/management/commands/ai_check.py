"""Tries Gemini with your key before launch: words, a poster from a product photo (English and Tamil) and, with
--video, one short video. Saves what it made in media/ai-check/ so you can look at it, and prints what it cost.

    python manage.py ai_check --photo C:/photos/saree.jpg --logo C:/photos/logo.png
    python manage.py ai_check --photo saree.jpg --video          (a video costs more: try it once)
"""
import time
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.coach import gemini
from apps.coach.limits import PRICES

SCHEMA = {"type": "object", "properties": {"headline": {"type": "string"}, "caption": {"type": "string"}},
          "required": ["headline", "caption"]}


class Command(BaseCommand):
    help = "Try the Gemini models with your key (words, posters, optional video) and print the cost"

    def add_arguments(self, parser):
        parser.add_argument("--photo", help="A product photo (JPG or PNG)")
        parser.add_argument("--logo", help="A logo (PNG)")
        parser.add_argument("--video", action="store_true", help="Also make one short video (costs more)")
        parser.add_argument("--shop", default="Lakshmi Silks", help="Shop name to write on the sample poster")

    def cost(self, model, tin, tout):
        pin, pout = PRICES.get(model, (0, 0))
        usd = (tin * pin + tout * pout) / 1_000_000
        return f"{tin} in / {tout} out tokens, about Rs {usd * settings.USD_TO_INR:.2f}" + ("" if model in PRICES else " (no price on file)")

    def handle(self, *args, **opts):
        if not gemini.configured():
            raise CommandError("Set GEMINI_API_KEY in backend/.env first.")
        out = Path(settings.MEDIA_ROOT) / "ai-check"
        out.mkdir(parents=True, exist_ok=True)
        failed = 0

        self.stdout.write(f"1. Words ({settings.GEMINI_TEXT_MODEL})")
        try:
            t0 = time.time()
            text, tin, tout = gemini.words(settings.GEMINI_TEXT_MODEL, "You write short ads for small shops in India. Reply in Tamil.",
                                           "A headline and a one-line Instagram caption for new silk sarees.", SCHEMA, 600)
            self.stdout.write(self.style.SUCCESS(f"  PASS  {text[:160]}"))
            self.stdout.write(f"        {time.time() - t0:.1f}s, {self.cost(settings.GEMINI_TEXT_MODEL, tin, tout)}")
        except gemini.GeminiError as exc:
            failed += 1
            self.stdout.write(self.style.ERROR(f"  FAIL  {exc}"))

        photo = Path(opts["photo"]).read_bytes() if opts.get("photo") else None
        logo = Path(opts["logo"]).read_bytes() if opts.get("logo") else None
        from apps.marketing.studio import _shrink, _to_poster
        model = settings.STUDIO_IMAGE_MODEL
        for lang, words in (("English", ('"New Silk Collection"', '"Chat on WhatsApp"')),
                            ("Tamil (Tamil script)", ('"புதிய பட்டு சேலைகள்"', '"WhatsApp-ல் பேசுங்கள்"'))):
            self.stdout.write(f"2. Poster in {lang} ({model}, {settings.STUDIO_IMAGE_SIZE})")
            parts = []
            if photo:
                parts.append(gemini.image_part(_shrink(photo, 1536)))
            if logo:
                parts.append(gemini.image_part(_shrink(logo, 768, "PNG"), "image/png"))
            parts.append(gemini.text_part(
                f"Design a professional Instagram ad poster, portrait 4:5, for {opts['shop']}, a saree boutique in Karur, India. "
                + ("The first image is the owner's real product: keep it exactly as it is (colours, pattern, details), make it the hero. " if photo else
                   "There is no product photo: make a graphic, typographic poster and do not invent a product. ")
                + ("The last image is the logo: place it small in a top corner exactly as given. " if logo else "")
                + f"Write exactly these words in {lang} and no others: headline {words[0]}, button {words[1]}, shop name \"{opts['shop']}\". "
                  "No prices or numbers. Elegant, premium, readable on a phone, all text well inside the edges."))
            try:
                t0 = time.time()
                try:
                    data, _, (tin, tout) = gemini.image(model, parts, "4:5", settings.STUDIO_IMAGE_SIZE)
                    aspect = "4:5"
                except gemini.GeminiError as exc:
                    if "aspect" not in str(exc).lower():
                        raise
                    data, _, (tin, tout) = gemini.image(model, parts, "3:4", settings.STUDIO_IMAGE_SIZE)
                    aspect = "3:4 (4:5 not accepted; cropped)"
                path = out / f"poster-{lang.split()[0].lower()}.jpg"
                path.write_bytes(_to_poster(data))
                self.stdout.write(self.style.SUCCESS(f"  PASS  saved {path}  (asked {aspect})"))
                self.stdout.write(f"        {time.time() - t0:.1f}s, {self.cost(model, tin, tout)}. Check that the words are spelled right.")
            except gemini.GeminiError as exc:
                failed += 1
                self.stdout.write(self.style.ERROR(f"  FAIL  {exc}"))

        if opts["video"]:
            vmodel = settings.STUDIO_VIDEO_MODEL
            self.stdout.write(f"3. Video ({vmodel}, {settings.STUDIO_VIDEO_SECONDS}s {settings.STUDIO_VIDEO_RESOLUTION} 9:16)")
            if not photo:
                raise CommandError("A video needs --photo.")
            try:
                t0 = time.time()
                data, _, (tin, tout) = gemini.video(vmodel, [gemini.image_part(_shrink(photo, 1536)), gemini.text_part(
                    "A vertical product video for an Instagram Reel: this exact saree (keep its colours and pattern exactly), slow cinematic "
                    "camera move, soft premium light, an elegant boutique setting. No text, no logos, no faces, soft music only.")],
                    "9:16", settings.STUDIO_VIDEO_SECONDS, settings.STUDIO_VIDEO_RESOLUTION)
                path = out / "video.mp4"
                path.write_bytes(data)
                self.stdout.write(self.style.SUCCESS(f"  PASS  saved {path} ({len(data) // 1024} KB)"))
                self.stdout.write(f"        {time.time() - t0:.1f}s, {self.cost(vmodel, tin, tout)}")
            except gemini.GeminiError as exc:
                failed += 1
                self.stdout.write(self.style.ERROR(f"  FAIL  {exc}"))

        self.stdout.write(self.style.ERROR(f"\n{failed} check(s) failed.") if failed else self.style.SUCCESS("\nGemini works with this key."))
