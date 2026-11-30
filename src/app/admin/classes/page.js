
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import ClassesManagement from "./ClassesManagement";

const allowedRoles = ["superAdmin", "principal"];

export default async function ClassesPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/admin/dashboard");
  }

  return <ClassesManagement />;
}
