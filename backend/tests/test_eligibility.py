"""The common pool of eligibility lines (Catalogue > Eligibility).

What it protects: only the platform team manages the pool; a line is not added twice (case and spacing aside); the
college editor is offered the pool; renaming a line renames it on the courses that picked it; deleting a line leaves
those courses as they are; a course can hold several lines, longer together than the old 300 characters.
"""

import uuid

from sqlalchemy import delete, select

from core.database import AsyncSessionLocal
from models.course import Course
from models.eligibility import EligibilityCriterion

API = "/api/v1/admin/eligibility"


async def test_eligibility_pool(client, world):
    tag = uuid.uuid4().hex[:6]
    first, second = f"Test line one {tag} with 50% marks", f"Test line two {tag}"
    h = world.admin.h
    course_id = uuid.uuid4()
    try:
        # Only the platform team.
        assert (await client.get(API, headers=world.student.h)).status_code == 403
        assert (await client.post(API, json={"texts": [first]}, headers=world.admin_a.h)).status_code == 403

        # Added once; the same words again (other case, extra spaces) are not added a second time.
        r = await client.post(API, json={"texts": [first, f"  {first.upper()}  ", second], "categories": ["Engineering"]}, headers=h)
        assert r.status_code == 201, r.text
        assert {i["text"] for i in r.json()["data"]["items"]} == {first, second}
        r = await client.post(API, json={"texts": [first.lower()]}, headers=h)
        assert [i["text"] for i in r.json()["data"]["items"]] == [first]
        items = {i["text"]: i for i in (await client.get(API, headers=h)).json()["data"]}
        assert items[first]["categories"] == ["Engineering"]
        assert (await client.post(API, json={"texts": ["x" * 201]}, headers=h)).status_code == 422

        # The college editor is offered the pool.
        pools = (await client.get("/api/v1/admin/colleges/pools", headers=h)).json()["data"]
        assert {"text": first, "categories": ["Engineering"]} in pools["eligibility"]

        # A course that picked both lines (and one typed of its own), longer together than 300 characters.
        typed = "Typed on this course only " + "x" * 280
        async with AsyncSessionLocal() as db:
            db.add(Course(id=course_id, college_id=world.college_a.id, name=f"Test Course {tag}", specialisation="", duration="2 Years",
                          mode="Full Time", fees="5L", exams=[], eligibility="\n".join([first, second, typed])))
            await db.commit()
        items = {i["text"]: i for i in (await client.get(API, headers=h)).json()["data"]}
        assert items[first]["usedBy"] == 1 and items[second]["usedBy"] == 1

        # Renaming a line renames it on that course; the other lines stay as they were.
        renamed = f"Test line one {tag}, 55% marks"
        r = await client.patch(f"{API}/{items[first]['id']}", json={"text": renamed, "categories": []}, headers=h)
        assert r.status_code == 200, r.text
        async with AsyncSessionLocal() as db:
            assert (await db.get(Course, course_id)).eligibility.split("\n") == [renamed, second, typed]
        # A name already in the list is refused.
        assert (await client.patch(f"{API}/{items[first]['id']}", json={"text": second.upper()}, headers=h)).status_code == 409

        # Deleting takes it out of the pool only; the course keeps the line.
        r = await client.post(f"{API}/delete", json={"ids": [items[second]["id"]]}, headers=h)
        assert r.status_code == 200 and r.json()["data"]["deleted"] == 1
        assert second not in {i["text"] for i in (await client.get(API, headers=h)).json()["data"]}
        async with AsyncSessionLocal() as db:
            assert second in (await db.get(Course, course_id)).eligibility.split("\n")
    finally:
        async with AsyncSessionLocal() as db:
            await db.execute(delete(Course).where(Course.id == course_id))
            await db.execute(delete(EligibilityCriterion).where(EligibilityCriterion.text.ilike(f"%{tag}%")))
            await db.commit()
