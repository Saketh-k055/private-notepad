import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Workspace from "@/components/workspace";

export const metadata = { title: "Workspace · QuietPad" };

export default async function WorkspacePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return <Workspace username={session.sub} />;
}
