import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const instant = false;

export default async function Home() {
  const user = await getCurrentUser();
  if (user) {
    if (user.peran === "super_admin" || user.peran === "admin_divisi") {
      redirect("/admin");
    } else {
      redirect("/dashboard");
    }
  }
  redirect("/login");
}
