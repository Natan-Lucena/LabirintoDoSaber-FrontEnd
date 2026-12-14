// Role / permission rules - single source of truth (gap-e5 §4). UI gating only:
// the server is authoritative (403). On any 403 FORBIDDEN_ROLE, call session.refresh().
//
// Two independent axes:
//   1. clinic axis  -> permissionsFor(me.clinic)       (role from GET /educator/me)
//   2. patient axis -> isPatientOwner(student)          (Student.access; absent = OWNER)

export const ROLE_LABELS = {
  ADMIN: "Administrador(a)",
  PROFESSIONAL: "Profissional",
};

export function roleLabel(role) {
  return ROLE_LABELS[role] || "";
}

/** Verbatim port of the mobile permissionsFor (M:src/features/permissions/permissions.ts). */
export function permissionsFor(clinic) {
  if (!clinic) {
    return {
      role: null,
      inClinic: false,
      canInvite: false,
      canManageTeam: false,
      canLeaveTeam: false,
    };
  }
  const admin = clinic.role === "ADMIN";
  return {
    role: clinic.role,
    inClinic: true,
    canInvite: admin,
    canManageTeam: admin,
    canLeaveTeam: true,
  };
}

/** Create a clinic / accept an invite: only without a clinic. */
export function canJoinOrCreateTeam(clinic) {
  return !clinic;
}

/** owner <=> student.access !== "SHARED" (absent counts as owner). */
export function isPatientOwner(student) {
  return !!student && student.access !== "SHARED";
}

/** status absent = ACTIVE. */
export function isPatientArchived(student) {
  return !!student && student.status === "ARCHIVED";
}

/**
 * Patient-axis capabilities (gap-e5 §4.2, §6.5).
 * - Clinical reads and writes (sessions, evolution, plans, scales, anamnese, reports,
 *   appointments) are allowed to owner AND shared colleague; creating new records is
 *   blocked while the patient is archived (server answers 409 STUDENT_ARCHIVED).
 * - Owner-only: edit record/learningTopics/guardian, documents, share, archive, transfer.
 * - canShare also needs a clinic: pass me.clinic as 2nd argument.
 */
export function patientPermissions(student, clinic) {
  const isOwner = isPatientOwner(student);
  const isArchived = isPatientArchived(student);
  return {
    isOwner,
    isShared: !!student && !isOwner,
    isArchived,
    canRead: !!student,
    canCreateRecords: !!student && !isArchived,
    canEditRecord: isOwner,
    canManageDocuments: isOwner,
    canShare: isOwner && !!clinic,
    canArchive: isOwner,
    canTransfer: isOwner,
  };
}

/**
 * "{profissão} · {papel}" with a clinic (just the role without profession);
 * without a clinic: the profession, else the e-mail. (M:src/features/team/roles.ts)
 */
export function professionAndRole(educator) {
  if (!educator) return "";
  const profession = (educator.profession || "").trim();
  if (educator.clinic) {
    const role = roleLabel(educator.clinic.role);
    return profession ? `${profession} · ${role}` : role;
  }
  return profession || educator.email || "";
}
