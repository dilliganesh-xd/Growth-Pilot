def me_payload(user):
    from apps.billing.access import active_entitlement, challenge_unlocked, paywall_due
    from apps.core.models import SiteConfig

    biz = getattr(user, "business", None)
    ent = active_entitlement(user)
    cfg = SiteConfig.get()
    return {
        "id": user.id,
        "name": user.name,
        "first_name": user.first_name,
        "phone": user.phone,
        "language": user.language,
        "arm": user.arm,
        "tier": ent.tier if ent else "free",
        "plan_ends_at": ent.ends_at if ent else None,
        "interview_completed": bool(biz and biz.interview_completed_at),
        "challenge_unlocked": challenge_unlocked(user),
        "paywall_due": paywall_due(user),
        "support": {"whatsapp": cfg.support_whatsapp, "email": cfg.support_email},
    }
