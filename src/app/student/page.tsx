"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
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
          "id, school_id, admission_no, first_name, middle_name, last_name, gender, dob, address, phone, admission_date, photo_path"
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

  if (!studentId) {
    return <p className="text-sm text-slate-500">{en.studentProfile.missingId}</p>;
  }
  if (loading) {
    return <p className="text-sm text-slate-500">{en.common.loading}</p>;
  }
  if (!student) {
    return <p className="text-sm text-slate-500">{en.studentProfile.notFound}</p>;
  }

  return (
    <div className="space-y-6">
      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
      ) : null}
      {statusMsg ? (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{statusMsg}</p>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt={student.first_name} className="h-16 w-16 rounded object-cover" />
          ) : null}
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              {[student.first_name, student.middle_name, student.last_name].filter(Boolean).join(" ")}
            </h1>
            <p className="text-xs text-slate-500">
              {student.admission_no} · {student.dob}
            </p>
          </div>
        </div>

        <form onSubmit={saveStudent} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            disabled={!canEdit}
            value={student.first_name}
            onChange={(e) => setStudent({ ...student, first_name: e.target.value })}
            placeholder={en.students.firstName}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            disabled={!canEdit}
            value={student.last_name}
            onChange={(e) => setStudent({ ...student, last_name: e.target.value })}
            placeholder={en.students.lastName}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            disabled={!canEdit}
            value={student.phone}
            onChange={(e) => setStudent({ ...student, phone: e.target.value })}
            placeholder={en.students.phone}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            disabled={!canEdit}
            value={student.address}
            onChange={(e) => setStudent({ ...student, address: e.target.value })}
            placeholder={en.students.address}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          {canEdit ? (
            <>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-600">{en.studentProfile.photoLabel}</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => void uploadPhoto(e.target.files?.[0])}
                  className="mt-1 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-medium text-white"
                >
                  {en.common.save}
                </button>
              </div>
            </>
          ) : null}
        </form>
      </section>

      {canEdit ? (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{en.studentProfile.guardiansTab}</h2>
            <form onSubmit={addGuardian} className="mt-3 grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder={en.studentProfile.guardianName}
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder={en.studentProfile.relation}
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                placeholder={en.studentProfile.guardianPhone}
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
              >
                {en.common.create}
              </button>
            </form>
            <div className="mt-3 divide-y divide-slate-200 text-sm">
              {guardians.length === 0 ? (
                <p className="text-slate-500">{en.common.empty}</p>
              ) : (
                guardians.map((g) => (
                  <div key={g.id} className="py-2">
                    {g.name} ({g.relation}) · {g.phone}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{en.studentProfile.consentsTab}</h2>
            <form onSubmit={recordConsent} className="mt-3 grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder={en.studentProfile.guardianName}
                value={consentGuardian}
                onChange={(e) => setConsentGuardian(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder={en.studentProfile.consentMethod}
                value={consentMethod}
                onChange={(e) => setConsentMethod(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
              >
                {en.studentProfile.recordConsent}
              </button>
            </form>
            <div className="mt-3 divide-y divide-slate-200 text-sm">
              {consents.length === 0 ? (
                <p className="text-slate-500">{en.common.empty}</p>
              ) : (
                consents.map((c) => (
                  <div key={c.id} className="py-2">
                    {c.guardian_name} · {c.method} · {c.consent_date}
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

export default function StudentProfilePage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-sm text-slate-500">{en.common.loading}</p>}>
        <StudentProfileInner />
      </Suspense>
    </AppShell>
  );
}
