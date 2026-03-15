"""Seed subscription plans and credit packs into the database.

Usage: python -m app.seed
"""

import asyncio

from sqlalchemy import select

from app.database import async_session_factory
from app.models.credit import CreditPack
from app.models.plan import Plan

PLANS = [
    {
        "name": "Starter",
        "slug": "starter",
        "description": "Perfect for small clinics",
        "price_usd": 29,
        "price_inr": 799,
        "max_doctors": 2,
        "max_receptionists": 1,
        "included_credits": 200,
        "is_custom": False,
        "features": {"analytics": True, "whatsapp_bot": True},
        "is_active": True,
        "sort_order": 0,
    },
    {
        "name": "Growth",
        "slug": "growth",
        "description": "For growing multi-doctor clinics",
        "price_usd": 79,
        "price_inr": 1999,
        "max_doctors": 10,
        "max_receptionists": 2,
        "included_credits": 500,
        "is_custom": False,
        "features": {"analytics": True, "whatsapp_bot": True, "priority_support": True, "multi_location": True},
        "is_active": True,
        "sort_order": 1,
    },
    {
        "name": "Enterprise",
        "slug": "enterprise",
        "description": "Custom solution for large clinic chains",
        "price_usd": 0,
        "price_inr": 0,
        "max_doctors": -1,
        "max_receptionists": -1,
        "included_credits": -1,
        "is_custom": True,
        "features": {
            "analytics": True,
            "whatsapp_bot": True,
            "priority_support": True,
            "multi_location": True,
            "custom_branding": True,
            "api_access": True,
            "dedicated_support": True,
        },
        "is_active": True,
        "sort_order": 2,
    },
]

CREDIT_PACKS = [
    {"name": "100 Credits", "slug": "pack-100", "credits": 100, "price_usd": 5, "price_inr": 149, "sort_order": 0},
    {"name": "500 Credits", "slug": "pack-500", "credits": 500, "price_usd": 20, "price_inr": 549, "sort_order": 1},
    {"name": "2000 Credits", "slug": "pack-2000", "credits": 2000, "price_usd": 60, "price_inr": 1499, "sort_order": 2},
]


async def seed_plans() -> None:
    async with async_session_factory() as session:
        # Seed plans
        for plan_data in PLANS:
            result = await session.execute(
                select(Plan).where(Plan.slug == plan_data["slug"])
            )
            existing = result.scalar_one_or_none()

            if existing:
                for key, value in plan_data.items():
                    setattr(existing, key, value)
                print(f"Updated plan: {plan_data['name']}")
            else:
                plan = Plan(**plan_data)
                session.add(plan)
                print(f"Created plan: {plan_data['name']}")

        # Deactivate old plans that no longer exist
        old_slugs = {"free", "pro"}
        for slug in old_slugs:
            result = await session.execute(
                select(Plan).where(Plan.slug == slug)
            )
            old_plan = result.scalar_one_or_none()
            if old_plan:
                old_plan.is_active = False
                print(f"Deactivated old plan: {old_plan.name}")

        # Seed credit packs
        for pack_data in CREDIT_PACKS:
            result = await session.execute(
                select(CreditPack).where(CreditPack.slug == pack_data["slug"])
            )
            existing = result.scalar_one_or_none()

            if existing:
                for key, value in pack_data.items():
                    setattr(existing, key, value)
                print(f"Updated credit pack: {pack_data['name']}")
            else:
                pack = CreditPack(**pack_data)
                session.add(pack)
                print(f"Created credit pack: {pack_data['name']}")

        await session.commit()
    print("Seed complete.")


async def main() -> None:
    await seed_plans()


if __name__ == "__main__":
    asyncio.run(main())
