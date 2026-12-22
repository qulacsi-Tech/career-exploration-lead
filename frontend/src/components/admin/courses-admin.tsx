"use client";

import { createCourse, deleteCourses, saveCourse, setArchived } from "@/lib/admin-actions";
import type { AdminCourse, AdminSpecialisation } from "@/lib/api";
import { ChildDelivery, DELIVERY_LABEL, DeliveryField } from "@/components/admin/delivery-fields";
import { AdminSubsection } from "@/components/admin/admin-section";
import { ResourceAdmin, FieldGrid } from "@/components/admin/resource-admin";
import { TextField, Field, NamesInput, ParentPicker } from "@/components/admin/admin-fields";
import { CourseCollegesEditor } from "@/components/admin/course-colleges-editor";
import { CoursePageEditor } from "@/components/admin/course-page-editor";
import { SimilarCoursesPicker } from "@/components/admin/similar-courses-picker";

/**
 * The second level: B.Tech, B.E., MBA, BBA. A course is a name and the categories it sits under;
 * fees, duration and eligibility are entered per college, on the college form or in this course's Colleges tab. A course can sit
 * under several categories, and a college that picks one of them is offered this course.
 */
export function CoursesAdmin({ courses, streams, specialisations = [], exams = [] }: { courses: AdminCourse[]; streams: string[]; specialisations?: AdminSpecialisation[]; /** Exam names the course page can list. */ exams?: string[] }) {
  const options = streams.map((name) => ({ value: name, label: name }));
  const picker = (defaults: string[]) => (
    <ParentPicker
      label="Categories"
      name="streams"
      options={options}
      defaultValues={defaults}
      emptyNote="Add a category first."
      className="sm:col-span-2"
    />
  );

  return (
    <ResourceAdmin<AdminCourse>
      title="Courses"
      description="The degrees and programmes, such as B.Tech, B.E., MBA and BBA. Pick the categories each one sits under."
      addLabel="Add course"
      addDescription="One or more names, and the categories they sit under. Fees and duration are filled in on the college."
      rows={courses}
      getKey={(course) => course.slug}
      searchIn={(course) => [course.name, ...course.streams]}
      searchPlaceholder="Search course or category"
      columns={[
        {
          key: "name",
          label: "Course",
          className: "text-ink",
          render: (course) => <p className="font-medium text-ink">{course.name}</p>,
        },
        { key: "streams", label: "Under categories", render: (course) => course.streams.join(", ") || "—" },
        { key: "delivery", label: "Availability", render: (course) => DELIVERY_LABEL[course.delivery ?? "offline"] },
        { key: "colleges", label: "Colleges", render: (course) => course.shownCount.toLocaleString("en-IN") },
      ]}
      renderView={(course) => (
        <AdminSubsection title="Details">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            <Field label="Categories" value={course.streams.join(", ") || "—"} />
            <Field label="Availability" value={DELIVERY_LABEL[course.delivery ?? "offline"]} />
            <Field label="Colleges offering" value={course.shownCount.toLocaleString("en-IN")} />
            <Field label="Similar courses" value={(course.similarCourses ?? []).map((s) => courses.find((c) => c.slug === s)?.name ?? s).join(", ") || "—"} />
            <Field label="Full name" value={course.fullName || "—"} />
            <Field label="Level" value={course.level || "—"} />
            <Field label="Duration" value={course.duration || "—"} />
            <Field label="Average fees" value={course.averageFees || "—"} />
            <Field label="Modes" value={course.modes.join(", ") || "—"} />
            <Field label="About" value={course.about ? "Written" : "—"} />
          </dl>
        </AdminSubsection>
      )}
      editTabs={[
        {
          id: "basic",
          label: "Details",
          render: (course) => (
            <FieldGrid>
              <TextField label="Name" name="name" defaultValue={course.name} required maxLength={200} />
              {picker(course.streams)}
              <SimilarCoursesPicker
                courseName={course.name}
                options={courses.filter((c) => c.slug !== course.slug && !c.archived).map((c) => ({ slug: c.slug, name: c.name }))}
                defaultSlugs={course.similarCourses ?? []}
                className="sm:col-span-2"
              />
              <DeliveryField defaultValue={course.delivery} className="sm:col-span-2" />
              <ChildDelivery
                label={`Specialisations under ${course.name}`}
                items={specialisations.filter((s) => s.courseSlugs.includes(course.slug)).map((s) => ({ slug: s.slug, name: s.name, delivery: s.delivery ?? "offline" }))}
                emptyNote="No specialisations sit under this course yet. Add them in the Specialisations tab."
                className="sm:col-span-2"
              />
            </FieldGrid>
          ),
        },
        {
          id: "page",
          label: "Course page",
          render: (course) => <CoursePageEditor course={course} exams={exams} />,
        },
        {
          id: "colleges",
          label: "Colleges & details",
          render: (course) => <CourseCollegesEditor slug={course.slug} name={course.name} />,
        },
      ]}
      onSave={(course, data) => saveCourse(course.slug, data)}
      onAdd={(data) => createCourse(undefined, data)}
      onBulkDelete={(rows) => deleteCourses(rows.map((c) => c.slug))}
      isArchived={(item) => !!item.archived}
      onArchive={(item, archived) => setArchived("courses", item.slug, archived)}
      renderAddForm={() => (
        <>
          <NamesInput label="Names" name="name" placeholder="B.Tech" className="sm:col-span-2" />
          {picker([])}
          <DeliveryField className="sm:col-span-2" />
        </>
      )}
    />
  );
}
