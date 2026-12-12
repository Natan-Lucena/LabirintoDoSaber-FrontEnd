// Small gating helper over permissions.js. UI only; the server stays authoritative.
//
//   <Can do="canInvite">…</Can>                         clinic axis (permissionsFor(me.clinic))
//   <Can do="canEditRecord" student={student}>…</Can>   patient axis (patientPermissions)
//   <Can do="canShare" student={student} fallback={<p>Entre numa equipe…</p>}>…</Can>
import { useSession } from "./SessionProvider";
import { patientPermissions } from "./permissions";

export default function Can({ do: action, student, fallback = null, children }) {
  const { permissions, clinic } = useSession();
  const source = student !== undefined ? patientPermissions(student, clinic) : permissions;
  return source && source[action] ? children : fallback;
}
