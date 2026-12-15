"""AI Studio: posters and short videos made by Gemini from the owner's own product photos, logo and business.

    poster   the owner's real product (from their photos) placed in a designed ad poster, with their logo,
             brand colours and the exact words of the ad (headline, offer, call to action, shop name). 4:5.
    video    a short vertical video (9:16) that brings their product photo to life: slow camera move, light,
             a setting that suits the business. No words in the video (the ad's text carries them).

Honesty rules, written into every prompt: the product stays exactly as in the photo (no recolouring, no new
products); no prices, discounts, dates or claims the owner did not type; the offer is drawn as typed. With no
product photo, a poster is graphic and typographic only, it never invents a product.

Every poster uses 1 AI creative, a video STUDIO_VIDEO_CREATIVES (and videos have a monthly limit); a failed job is given back. The work runs in a
background task (Celery), or a thread when there is no Redis (development).
"""
import io
import logging
import threading
from decimal import Decimal

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import close_old_connections
from django.utils import timezone

from apps.core.api import AppError

from .models import AdCreative, ProductPhoto, StudioJob

log = logging.getLogger("growthpilot")

LANGS = {"en": "English", "ta": "Tamil (Tamil script)", "hi": "Hindi (Devanagari script)"}

THEMES = {
    "elegant": "elegant and premium: a refined headline typeface, thin gold accents, calm space around the product",
    "bold": "bold sale style: a big heavy headline, strong contrast and energetic shapes",
    "minimal": "minimal and modern: clean sans-serif type, lots of white space, one accent colour",
    "festive": "festive Indian celebration: warm gold and rich colours, soft diya lights or flowers at the edges",
}

# Each kind of business gets its own design language, so a jewellery shop and a gym never get the same poster.
# style: how it should feel; looks: the 3 posters of a set (studio, lifestyle, graphic), so the owner has a real choice;
# scene: the setting for the short video.
DESIGN = {
    "boutique": ("fashion editorial: elegant serif headline, fabric textures, soft daylight, the feel of a premium Indian fashion label", [
        "Editorial hero: the garment large and centred, softly draped or on an elegant mannequin form, on a backdrop in the brand colours.",
        "Lifestyle scene: the garment in a graceful setting such as a sunlit boutique corner, a carved doorway or a festive home, no face shown.",
        "Fashion magazine cover: the garment cut out over bold colour blocks, a big stylish headline, thin lines and fabric pattern accents.",
    ], "a sunlit boutique with soft fabric movement and a slow pan across the folds and details"),
    "cafe": ("warm and appetising: rich, true food colours, warm light, rounded friendly type, a cosy café feel", [
        "Close-up hero: the food or bake large, crisp and appetising on a simple plate, shallow depth of field, a warm backdrop.",
        "Table scene: top-down flat lay on a wooden café table with a cup, napkin and crumbs, natural window light.",
        "Bold menu-board graphic: the item cut out over a chalkboard or bold colour background with doodled accents.",
    ], "a cosy café counter, gentle steam or a slow turn of the plate, warm morning light"),
    "restaurant": ("bold and hungry: rich, saturated food colours, steam, dark moody backdrop, big confident type", [
        "Signature dish hero: the dish large and steaming on a dark backdrop, dramatic side light, garnish detail.",
        "Feast scene: the dish on a laid table with family-style bowls around it, warm restaurant light.",
        "Street-food graphic: the dish cut out over bold colours and spice-pattern shapes, a big punchy headline.",
    ], "a restaurant table with gentle rising steam and a slow push-in on the dish"),
    "salon": ("soft and glamorous: blush and nude tones, clean beauty lighting, elegant thin type, gentle glow", [
        "Beauty hero: the product or result as a clean, glowing close-up on a soft pastel backdrop.",
        "Salon scene: a bright, stylish salon chair, mirror and tools in soft focus, calm and premium.",
        "Glow graphic: soft gradients, petals and light flares in the brand colours, an elegant headline.",
    ], "a bright, calm salon with soft light, mirrors and gentle sparkle"),
    "jewellery": ("luxury and precious: deep velvet backdrop, gold and gem highlights, fine serif type, lots of calm space", [
        "Macro hero: the jewellery piece large and razor-sharp on dark velvet, sparkling highlights, rich shadow.",
        "Lifestyle scene: the piece on an elegant jewellery stand or silk with flowers, no face shown, soft golden light.",
        "Royal graphic: the piece cut out over a rich colour with fine gold frames and traditional motifs.",
    ], "dark velvet with a slow turn of the piece so the stones and metal catch the light"),
    "electronics": ("modern tech: dark gradients with a neon glow, sharp sans-serif type, clean product reflections", [
        "Product hero: the device floating at a slight angle over a dark gradient, rim light and a soft reflection.",
        "In-use scene: the device on a modern desk or in a hand-free setup, cool daylight, sleek and tidy.",
        "Spec-style graphic: the device cut out with bold geometric shapes and glowing lines, a strong headline.",
    ], "a dark studio with a slow orbit around the device and light sweeping over it"),
    "furniture": ("warm interiors: natural wood and linen tones, airy rooms, calm modern serif type", [
        "Showroom hero: the piece in a clean, bright room corner with soft shadow, true colours and texture.",
        "Home scene: the piece styled in a cosy living room with plants and cushions, golden-hour window light.",
        "Catalogue graphic: the piece cut out over warm colour blocks with thin outlines and generous space.",
    ], "a sunlit living room with a slow glide past the piece"),
    "grocery": ("fresh and cheerful: bright, clean colours, fresh produce, friendly rounded type, a tidy store feel", [
        "Fresh hero: the products arranged neatly and close up, bright and fresh on a clean backdrop.",
        "Store scene: neat shelves or a basket of the products in a bright, clean shop.",
        "Offer-board graphic: the products cut out over bright colour panels with simple badges and shapes.",
    ], "a bright, tidy store aisle with a slow move past fresh products"),
    "fitness": ("high energy: dark backdrop with a bold accent colour, dynamic diagonal shapes, heavy condensed type", [
        "Equipment hero: the gym, equipment or product dramatic and sharp with strong rim light.",
        "Training scene: the gym floor in action, motion and energy, no face in focus.",
        "Power graphic: bold diagonal stripes and shapes in the brand colours, a huge headline.",
    ], "a gym with dramatic light and a slow, powerful push-in"),
    "classes": ("bright and trustworthy: clean layout, friendly colours, notebook and stationery accents, clear rounded type", [
        "Classroom hero: a bright, tidy classroom or study desk with books and stationery.",
        "Learning scene: a learning moment shown with hands, books or a whiteboard, no faces, warm and positive.",
        "Notebook graphic: ruled-paper texture, doodles and sticky-note shapes in the brand colours.",
    ], "a bright study desk with books and a slow, calm pan"),
    "events": ("celebration: soft bokeh lights, flowers, gold accents, elegant script-style headline", [
        "Decor hero: the decor, setup or photo work shown large, glowing and festive.",
        "Event scene: a beautifully decorated venue with warm fairy lights, no faces in focus.",
        "Invitation graphic: an invitation-card style layout with floral frames and gold lines.",
    ], "a decorated venue with warm fairy lights and a slow, dreamy glide"),
    "auto": ("rugged and trustworthy: dark metallic tones, tool and gear accents, strong industrial type", [
        "Vehicle hero: the bike or car (or the part) shining and sharp in a clean workshop, strong light.",
        "Workshop scene: a tidy, professional service bay with tools neatly arranged.",
        "Garage graphic: the vehicle cut out over bold stripes and metal textures, a strong headline.",
    ], "a clean workshop with light gliding along the polished vehicle"),
    "travel": ("wanderlust: wide scenic views, bright sky colours, adventurous bold type", [
        "Destination hero: the place or package image large and breathtaking, golden light.",
        "Journey scene: a travel moment such as a road, a window view or luggage, no faces in focus.",
        "Postcard graphic: a postcard or ticket-style layout with stamps and route lines in the brand colours.",
    ], "a scenic view with a slow, sweeping camera move"),
    "home_insta": ("handmade and personal: soft natural light, craft textures, warm friendly script and sans type", [
        "Craft hero: the handmade item large and detailed on a soft textured backdrop.",
        "Gift scene: the item styled as a gift with ribbon, paper and dried flowers, natural light.",
        "Scrapbook graphic: paper cut-outs, tape and doodles around the item in the brand colours.",
    ], "a soft, sunlit craft table with a slow turn of the handmade item"),
    "retail": ("clean and inviting: bright colours, clear product focus, friendly modern type", [
        "Product hero: the product large and centred on a clean backdrop in the brand colours.",
        "Shop scene: the product on a neat shelf or counter in a bright, inviting shop.",
        "Sale-style graphic: the product cut out over bold colour blocks and shapes, a big headline.",
    ], "a bright, neat shop with a slow move towards the product"),
}
# For "Other" and anything new: the same 3 looks, in a style the AI picks for the owner's own kind of business.
LOOKS = [
    "Studio hero: the product large and centred on a clean backdrop in the brand colours, soft shadow, premium lighting.",
    "Lifestyle scene: the product shown in a real, attractive setting that suits this business and its customers, natural light.",
    "Bold graphic: strong colour blocks and shapes in the brand colours, the product cut out on top, a big confident headline.",
]


def design_for(user):
    """(style, 3 looks, video scene) for this owner's kind of business."""
    biz = getattr(user, "business", None)
    slug = biz.segment.slug if biz and biz.segment else ""
    if slug in DESIGN:
        return DESIGN[slug]
    kind = (biz.kind if biz else "") or "small business"
    return (f"a style that suits a {kind}: the colours, textures, settings and type a top designer would choose for this kind "
            "of business", LOOKS, f"a setting that suits a {kind}, with a slow, smooth camera move")


def on():
    from apps.coach import gemini
    return settings.STUDIO_PROVIDER == "gemini" and gemini.configured()


def video_on():
    return on() and bool(settings.STUDIO_VIDEO_MODEL)


# --- Inputs -------------------------------------------------------------------------------------------------

def _shrink(data, max_side, fmt="JPEG"):
    """A phone photo can be 8 MB: send at most max_side pixels (fewer tokens, same look)."""
    from PIL import Image, ImageOps
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
    img.thumbnail((max_side, max_side))
    out = io.BytesIO()
    if fmt == "PNG":
        img.save(out, "PNG")
    else:
        img.convert("RGB").save(out, "JPEG", quality=90)
    return out.getvalue()


def _read(name):
    with default_storage.open(name, "rb") as f:
        return f.read()


def _photos(job):
    """The product photos for this job: picked ones, an uploaded one, or the owner's first photos."""
    names = list(job.spec.get("uploads") or [])
    ids = job.spec.get("photo_ids") or []
    qs = ProductPhoto.objects.filter(user=job.user)
    picked = [p.image.name for p in qs.filter(pk__in=ids)] if ids else []
    if not names and not picked and not job.spec.get("no_photo"):
        picked = [p.image.name for p in qs[:1 if job.kind == "poster" else 2]]
    out = []
    for name in (names + picked)[:3]:
        try:
            out.append(_shrink(_read(name), 1536))
        except Exception:  # noqa: BLE001 - a missing or broken photo is skipped
            log.warning("studio job %s: could not read %s", job.pk, name)
    return out


def _logo(user):
    biz = getattr(user, "business", None)
    if biz is None or not biz.brand_logo:
        return None
    try:
        return _shrink(_read(biz.brand_logo.name), 768, "PNG")
    except Exception:  # noqa: BLE001
        return None


def _business_lines(user):
    biz = getattr(user, "business", None)
    if biz is None:
        return "A small business in India.", "", ""
    kind = biz.kind or "small business"
    lines = [f"Business: {biz.shop_name or 'a small shop'}, a {kind}" + (f" in {biz.city}" if biz.city else "") + ", India."]
    for label, value in (("Sells", biz.products), ("Best sellers", biz.best_sellers), ("Customers", biz.customers),
                         ("Brand voice", biz.brand_voice), ("Tagline", biz.brand_tagline)):
        if value:
            lines.append(f"{label}: {value}")
    colours = " and ".join(c for c in (biz.brand_primary, biz.brand_secondary) if c)
    return "\n".join(lines), colours, biz.brand_theme or ""


# --- Prompts --------------------------------------------------------------------------------------------------

def poster_prompt(job, n_photos, has_logo):
    s = job.spec
    about, colours, theme = _business_lines(job.user)
    biz = getattr(job.user, "business", None)
    lang = LANGS.get(s.get("lang"), "English")
    style_line, looks, _ = design_for(job.user)
    look = looks[int(s.get("look", 0)) % len(looks)]
    words = [f'- Headline, the biggest text: "{s["headline"]}"']
    if s.get("offer"):
        words.append(f'- Offer badge, exactly as written: "{s["offer"]}"')
    if s.get("cta"):
        words.append(f'- Call to action at the bottom, like a button: "{s["cta"]}"')
    shop = (biz.shop_name if biz else "") or ""
    if shop:
        words.append(f'- Shop name, small: "{shop}"')
    contact = [v for v in ((biz.contact_phone if biz else ""), (f"@{biz.instagram_handle}" if biz and biz.instagram_handle else "")) if v]
    if contact and s.get("contact", True):
        words.append(f'- A thin contact strip at the very bottom: "{"  ·  ".join(contact)}"')

    if n_photos:
        product = (f"The first {n_photos} image{'s are' if n_photos > 1 else ' is'} the owner's real product photo"
                   f"{'s' if n_photos > 1 else ''}{' of ' + s['product'] if s.get('product') else ''}. Make this exact product the hero "
                   "of the poster. Keep it exactly as it is: the same colours, pattern, embroidery, print, shape and details. "
                   "Do not redesign, recolour or replace it, and do not add other products. You may cut it out, place it in a "
                   "fitting setting and improve the lighting.")
    else:
        product = ("There is no product photo. Do not draw or invent any product. Make a typographic, graphic poster with "
                   "shapes, patterns and decorative elements that suit this business.")
    logo = ("The last image is the shop's logo. Place it small and clean in a top corner, exactly as given: do not redraw, "
            "recolour or change it.") if has_logo else ""
    style = THEMES.get(s.get("theme") or theme, "modern and attractive, made for a small Indian business")
    audience = f"Made for these customers: {biz.customers}. Choose a design they would stop scrolling for.\n" if biz and biz.customers else ""
    occasion = f"Occasion: {s['occasion']}. Let the design reflect it.\n" if s.get("occasion") else ""
    return f"""Design a professional social media ad poster (Instagram and Facebook feed, portrait 4:5) for this business.
{about}

{product}
{logo}

Design language for this kind of business: {style_line}.
Look: {look}
Style: {style}.
{audience}{"Brand colours: " + colours + ". Use them as the main colours." if colours else "Choose colours that suit the business."}
{occasion}
Text on the poster, in {lang}. Write exactly these words, spelled exactly as given, and no other words:
{chr(10).join(words)}

Rules: no prices, discounts, numbers, dates, ratings or claims other than the words above. No watermark. No extra people or
faces. Keep all text and the logo well inside the edges (at least 6% margin). The text must be sharp and easy to read on a
phone, with strong contrast. A clean, uncluttered, premium design that looks made by a professional designer."""


def video_prompt(job):
    s = job.spec
    about, colours, theme = _business_lines(job.user)
    mood = THEMES.get(theme, "warm, premium and inviting")
    _, _, scene = design_for(job.user)
    product = s.get("product") or "the product"
    return f"""A {settings.STUDIO_VIDEO_SECONDS}-second vertical video (9:16) for an Instagram Reel and Facebook ad.
{about}

The reference image is the owner's real product photo of {product}. Show this exact product: keep its colours, pattern,
details and shape exactly as in the photo. Do not change it and do not add other products.
Camera: slow, smooth cinematic movement (a gentle push-in or a slow turn around the product), soft premium lighting,
setting: {scene}. Mood: {mood}.{" Colours of the setting: " + colours + "." if colours else ""}
{("Occasion: " + s["occasion"] + "." + chr(10)) if s.get("occasion") else ""}No text, no captions, no logos, no watermark. No people talking and no faces.
Sound: soft, pleasant background music only, no voice and no lyrics."""


# --- Starting jobs ------------------------------------------------------------------------------------------

def _today(user, kind):
    start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    return StudioJob.objects.filter(user=user, kind=kind, created_at__gte=start).exclude(status="failed").count()


def _save_upload(user, f):
    from .meta_views import IMAGE_EXT, _ext
    if _ext(f) not in IMAGE_EXT or f.size > 8 * 1024 * 1024:
        raise AppError("bad_photo", "Please choose a JPG, PNG or WEBP photo under 8 MB.")
    return default_storage.save(f"studio/inputs/{user.pk}-{f.name[-40:]}", f)


def start(user, kind, spec, ad=None, uploads=(), count=1):
    """Checks the allowance and daily limit, creates the jobs, charges them and starts the work. Returns the jobs."""
    from apps.billing import allowance
    if not on() or (kind == "video" and not video_on()):
        raise AppError("studio_off", "AI pictures are not switched on yet.", status_code=409)
    per_day = settings.STUDIO_VIDEOS_PER_DAY if kind == "video" else settings.STUDIO_POSTERS_PER_DAY
    if _today(user, kind) + count > per_day:
        raise AppError("studio_daily_limit", "You have made the most AI pictures for today. Please try again tomorrow.", status_code=429)
    units = settings.STUDIO_VIDEO_CREATIVES if kind == "video" else 1
    if kind == "video" and not allowance.videos(user)["left"]:
        raise AppError("studio_videos_used", "You have made all the AI videos in your plan this month.", status_code=409)
    allowance.check(user, "creative", need=units)
    count = min(count, allowance.usage(user)["creatives"]["left"])  # fewer left than asked for: make what is left
    spec = {**spec, "uploads": [_save_upload(user, f) for f in uploads][:3]}
    if kind == "video" and not (spec["uploads"] or spec.get("photo_ids") or user.product_photos.exists()):
        raise AppError("photo_required", "Add a product photo first. The video is made from your own photo.")
    jobs = []
    for i in range(count):
        job = StudioJob.objects.create(user=user, ad=ad, kind=kind, units=units,
                                       spec={**spec, "look": (int(spec.get("look", 0)) + i) % len(LOOKS), "chosen": bool(spec.get("chosen")) and i == 0})
        for _ in range(units):
            allowance.spend(user, "creative", f"studio_{kind}", ref=f"studio:{job.pk}")
        jobs.append(job)
    for job in jobs:
        queue(job)
    return jobs


def queue(job):
    if getattr(settings, "CELERY_TASK_ALWAYS_EAGER", False):
        def work():
            try:
                run(StudioJob.objects.get(pk=job.pk))
            finally:
                close_old_connections()
        threading.Thread(target=work, daemon=True).start()
    else:
        from .tasks import make_studio
        make_studio.delay(job.pk)


# --- Doing the work -------------------------------------------------------------------------------------------

def _to_poster(data):
    """Any picture -> 1080 x 1350 JPEG (4:5), cropped from the centre if the shape is a little different."""
    from PIL import Image
    img = Image.open(io.BytesIO(data)).convert("RGB")
    w, h = img.size
    target = 4 / 5
    if abs(w / h - target) > 0.01:
        if w / h > target:
            nw = int(h * target)
            img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        else:
            nh = int(w / target)
            img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    img = img.resize((1080, 1350), Image.LANCZOS)
    out = io.BytesIO()
    img.save(out, "JPEG", quality=92)
    return out.getvalue()


def _cost(model, tin, tout):
    from apps.coach.limits import PRICES
    pin, pout = PRICES.get(model, (0, 0))
    return Decimal(str(round((tin * pin + tout * pout) / 1_000_000 * settings.USD_TO_INR, 2)))


def make_poster(job):
    from apps.coach import gemini
    photos = _photos(job)
    logo = _logo(job.user)
    parts = [gemini.image_part(p) for p in photos]
    if logo:
        parts.append(gemini.image_part(logo, "image/png"))
    parts.append(gemini.text_part(poster_prompt(job, len(photos), bool(logo))))
    model = settings.STUDIO_IMAGE_MODEL
    try:
        data, _, usage = gemini.image(model, parts, "4:5", settings.STUDIO_IMAGE_SIZE)
    except gemini.GeminiError as exc:
        if "aspect" not in str(exc).lower():
            raise
        data, _, usage = gemini.image(model, parts, "3:4", settings.STUDIO_IMAGE_SIZE)  # cropped to 4:5 below
    return _to_poster(data), "jpg", model, usage


def make_video(job):
    from apps.coach import gemini
    photos = _photos(job)
    if not photos:
        raise gemini.GeminiError("no product photo to make the video from")
    parts = [gemini.image_part(p) for p in photos[:3]] + [gemini.text_part(video_prompt(job))]
    model = settings.STUDIO_VIDEO_MODEL
    data, _, usage = gemini.video(model, parts, "9:16", settings.STUDIO_VIDEO_SECONDS, settings.STUDIO_VIDEO_RESOLUTION)
    return data, "mp4", model, usage


def run(job):
    """Makes the picture or video. A failure gives the AI creatives back and keeps the reason for the owner."""
    from apps.billing.allowance import give_back
    from apps.coach import limits
    if job.status not in ("queued", "running"):
        return job
    job.status = "running"
    job.save(update_fields=["status"])
    try:
        data, ext, model, (tin, tout) = (make_video if job.kind == "video" else make_poster)(job)
        job.file.save(f"{job.kind}-{job.user_id}-{job.pk}.{ext}", ContentFile(data), save=False)
        job.model, job.tokens_in, job.tokens_out = model, tin, tout
        job.cost_inr = _cost(model, tin, tout)
        limits.record(job.user, f"studio_{job.kind}", model, tin, tout)
        if job.ad_id:
            ad = job.ad
            if ad.creatives.count() < 10:
                c = AdCreative.objects.create(ad=ad, kind="image" if job.kind == "poster" else "video")
                c.file.name = job.file.name
                c.save(update_fields=["file"])
                if job.spec.get("chosen") or (job.kind == "poster" and not ad.creatives.filter(chosen=True).exists()):
                    ad.creatives.update(chosen=False)
                    AdCreative.objects.filter(pk=c.pk).update(chosen=True)
                job.creative = c
        job.status = "done"
    except Exception as exc:  # noqa: BLE001 - a failed picture is not charged
        log.exception("studio job %s failed", job.pk)
        job.status = "failed"
        job.error = str(exc)[:300]
        give_back(f"studio:{job.pk}")
    job.finished_at = timezone.now()
    job.save()
    return job


def job_row(job):
    return {"id": job.pk, "kind": job.kind, "status": job.status, "look": job.spec.get("look", 0),
            "url": job.file.url if job.status == "done" and job.file else "",
            "creative_id": job.creative_id, "error": "" if job.status != "failed" else "The AI could not make this one. It was not counted."}
