import React from "react";
import { Navigate } from "react-router-dom";

// The reset is now a single 3-step flow on /forgotPassword; this route only redirects.
export default function ResetPasswordPage() {
  return <Navigate to="/forgotPassword" replace />;
}
