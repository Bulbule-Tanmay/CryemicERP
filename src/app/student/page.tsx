"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { StudentPlacement } from "@/components/StudentPlacement";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import { Button, Card, EmptyState, Input, ListRow, PageTitle } from "@/components/ui";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

interface StudentDetail {
  id: string;
  school_id: string;
  admission_no: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  gender: string;
  dob: string;
  address: string;
  phone: string;
  admission_date: string;
  photo_path: string | null;
  status: "active" | "left" | "inactive";
  gr_no: string;
  mother_name: string;
  category: string;
  previous_school: string;
  pen: string;
  apaar_id: string;
}

interface Guardian {
  id: string;
  name: string;
  relation: string;
  phone: string;
}

interface Consent {
  id: string;
  guardian_name: string;
  method: string;
  consent_date: string;
}

function StudentProfileInner() {
  const searchParams = useSearchParams();
  const studentId = searchParams.get("id");
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const profileId = data?.profile.id ?? null;
  const canEdit = data?.profile.role === "school_admin" || data?.profile.role === "clerk";

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [consents, setConsents] = useState<Consent[]>([]);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [guardianName, setGuardianName] = useState("");
  const [relation, setRelation] = useState("Parent");
  const [guardianPhone, setGuardianPhone] = useState("");

  const [consentGuardian, setConsentGuardian] = useState("");
  const [consentMethod, setConsentMethod] = useState("Paper Form");

  const loadStudent = useCallback(async () => {
    if (!studentId || !schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { data: st, error: stErr } = await supabase
        .from("students")
        .select(
          "id, school_id, admission_no, first_name, middle_name, last_name, gender, dob, address, phone, admission_date, photo_path, status, gr_no, mother_name, category, previous_school, pen, apaar_id"
        )
        .eq("id", studentId)
        .eq("school_id", schoolId)
        .maybeSingle<StudentDetail>();

      if (stErr) {
        setError(stErr.message);
        return;
      }
      setStudent(st ?? null);

      if (st?.photo_path) {
        const { data: signed } = await supabase.storage
          .from("school-files")
          .createSignedUrl(st.photo_path, 3600);
        setPhotoUrl(signed?.signedUrl ?? null);
      }

      if (canEdit) {
        const [{ data: gData }, { data: cData }] = await Promise.all([
          supabase
            .from("guardians")
            .select("id, name, relation, phone")
            .eq("school_id", schoolId)
            .eq("student_id", studentId),
          supabase
            .from("consents")
            .select("id, guardian_name, method, consent_date")
            .eq("school_id", schoolId)
            .eq("student_id", studentId)
            .order("consent_date", { ascending: false }),
        ]);
        setGuardians((gData ?? []) as Guardian[]);
        setConsents((cData ?? []) as Consent[]);
      }
    } finally {
      setLoading(false);
    }
  }, [studentId, schoolId, canEdit]);

  useEffect(() => {
    void loadStudent();
  }, [loadStudent]);

  async function saveStudent(e: FormEvent) {
    e.preventDefault();
    if (!student || !canEdit) return;
    setError(null);
    setStatusMsg(null);
    const supabase = getSupabaseClient();
    const { error: updErr } = await supabase
      .from("students")
      .update({
        first_name: student.first_name,
        middle_name: student.middle_name,
        last_name: student.last_name,
        gender: student.gender,
        phone: student.phone,
        address: student.address,
        gr_no: student.gr_no.trim(),
        mother_name: student.mother_name.trim(),
        category: student.category.trim(),
        previous_school: student.previous_school.trim(),
        pen: student.pen.trim(),
        apaar_id: student.apaar_id.trim(),
      })
      .eq("id", student.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    setStatusMsg(en.common.saved);
  }

  async function uploadPhoto(file: File | undefined) {
    if (!student || !schoolId || !file || !canEdit) return;
    const supabase = getSupabaseClient();
    const path = `${schoolId}/students/${student.id}-${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage
      .from("school-files")
      .upload(path, file, { upsert: true });
    if (upErr) {
      setError(upErr.message);
      return;
    }
    await supabase.from("students").update({ photo_path: path }).eq("id", student.id);
    await loadStudent();
  }

  async function addGuardian(e: FormEvent) {
    e.preventDefault();
    if (!student || !schoolId || !canEdit) return;
    const supabase = getSupabaseClient();
    const { error: insErr } = await supabase.from("guardians").insert({
      school_id: schoolId,
      student_id: student.id,
      name: guardianName.trim(),
      relation: relation.trim(),
      phone: guardianPhone.trim(),
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setGuardianName("");
    setGuardianPhone("");
    await loadStudent();
  }

  async function recordConsent(e: FormEvent) {
    e.preventDefault();
    if (!student || !schoolId || !profileId || !canEdit) return;
    const supabase = getSupabaseClient();
    const { error: insErr } = await supabase.from("consents").insert({
      school_id: schoolId,
      student_id: student.id,
      guardian_name: consentGuardian.trim(),
      method: consentMethod.trim(),
      recorded_by: profileId,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setConsentGuardian("");
    await loadStudent();
  }

  if (!studentId) return <EmptyState title={en.studentProfile.missingId} />;
  if (loading) return <TableSkeleton rows={5} />;
  if (!student) return <EmptyState title={en.studentProfile.notFound} />;

  const fullName = [student.first_name, student.middle_name, student.last_name]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <PageTitle
        title={fullName}
        subtitle={`${student.admission_no} · DOB ${student.dob}`}
        action={
          canEdit ? (
            <Link
              href="/documents"
              className="inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white hover:bg-[#1D4ED8]"
            >
              {en.dashboard.issueCertificate}
            </Link>
          ) : null
        }
      />

      {error ? (
        <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
          {error}
        </p>
      ) : null}
      {statusMsg ? (
        <p className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[13px] font-medium text-[#1D4ED8]">
          {statusMsg}
        </p>
      ) : null}

      <Card>
        <div className="flex items-center gap-4 pb-4">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt={student.first_name}
              className="h-16 w-16 rounded-lg border border-[#E2E8F0] object-cover"
            />
          ) : null}
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            {en.studentProfile.detailsTab}
          </h2>
        </div>

        <form onSubmit={saveStudent} className="grid gap-3 sm:grid-cols-2">
          <Input
            label={en.students.firstName}
            type="text"
            disabled={!canEdit}
            value={student.first_name}
            onChange={(e) => setStudent({ ...student, first_name: e.target.value })}
          />
          <Input
            label={en.students.lastName}
            type="text"
            disabled={!canEdit}
            value={student.last_name}
            onChange={(e) => setStudent({ ...student, last_name: e.target.value })}
          />
          <Input
            label={en.students.phone}
            type="text"
            disabled={!canEdit}
            value={student.phone}
            onChange={(e) => setStudent({ ...student, phone: e.target.value })}
          />
          <Input
            label={en.students.address}
            type="text"
            disabled={!canEdit}
            value={student.address}
            onChange={(e) => setStudent({ ...student, address: e.target.value })}
          />
          {(["gr_no", "mother_name", "category", "previous_school", "pen", "apaar_id"] as const).map(
            (key) => (
              <Input
                key={key}
                label={en.studentProfile[key]}
                type="text"
                disabled={!canEdit}
                value={student[key]}
                onChange={(e) => setStudent({ ...student, [key]: e.target.value })}
              />
            )
          )}
          {canEdit ? (
            <>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium text-[#0F172A]">
                  {en.studentProfile.photoLabel}
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => void uploadPhoto(e.target.files?.[0])}
                  className="text-[13px] text-[#64748B]"
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit">{en.common.save}</Button>
              </div>
            </>
          ) : null}
        </form>
      </Card>

      {data?.profile.role === "school_admin" && schoolId ? (
        <StudentPlacement
          schoolId={schoolId}
          studentId={student.id}
          status={student.status}
          onSaved={loadStudent}
        />
      ) : null}

      {canEdit ? (
        <>
          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              {en.studentProfile.guardiansTab}
            </h2>
            <form onSubmit={addGuardian} className="mt-3 grid gap-3 sm:grid-cols-4">
              <Input
                label={en.studentProfile.guardianName}
                type="text"
                required
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
              />
              <Input
                label={en.studentProfile.relation}
                type="text"
                required
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
              />
              <Input
                label={en.studentProfile.guardianPhone}
                type="text"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
              />
              <div className="flex items-end">
                <Button type="submit" className="w-full">
                  {en.common.create}
                </Button>
              </div>
            </form>
            <div className="mt-4">
              {guardians.length === 0 ? (
                <EmptyState title={en.common.empty} />
              ) : (
                guardians.map((g) => (
                  <ListRow key={g.id} className="text-[14px]">
                    <span className="font-medium text-[#0F172A]">{g.name}</span>{" "}
                    <span className="text-[#64748B]">
                      ({g.relation}) · {g.phone}
                    </span>
                  </ListRow>
                ))
              )}
            </div>
          </Card>

          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              {en.studentProfile.consentsTab}
            </h2>
            <form onSubmit={recordConsent} className="mt-3 grid gap-3 sm:grid-cols-3">
              <Input
                label={en.studentProfile.guardianName}
                type="text"
                required
                value={consentGuardian}
                onChange={(e) => setConsentGuardian(e.target.value)}
              />
              <Input
                label={en.studentProfile.consentMethod}
                type="text"
                required
                value={consentMethod}
                onChange={(e) => setConsentMethod(e.target.value)}
              />
              <div className="flex items-end">
                <Button type="submit" className="w-full">
                  {en.studentProfile.recordConsent}
                </Button>
              </div>
            </form>
            <div className="mt-4">
              {consents.length === 0 ? (
                <EmptyState title={en.common.empty} />
              ) : (
                consents.map((c) => (
                  <ListRow key={c.id} className="text-[14px]">
                    <span className="font-medium text-[#0F172A]">{c.guardian_name}</span>{" "}
                    <span className="text-[#64748B]">
                      · {c.method} · {c.consent_date}
                    </span>
                  </ListRow>
                ))
              )}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}

export default function StudentProfilePage() {
  return (
    <AppShell>
      <Suspense fallback={<TableSkeleton rows={5} />}>
        <StudentProfileInner />
      </Suspense>
    </AppShell>
  );
}
