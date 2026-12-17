import { Sidebar, Topbar } from "@/components/sidebar";
import { getCurrentProfile } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  return (
    <div className="min-h-screen bg-background text-primary-text">
      <Topbar onMenu={() => {}} />
      <div className="flex">
        <Sidebar userRole={profile.role} userBadge={profile.full_name?.slice(0, 1) ?? "U"} />
        <div className="flex-1 pl-64 pt-16 pb-12 px-8">
          {children}
        </div>
      </div>
    </div>
  );
}
