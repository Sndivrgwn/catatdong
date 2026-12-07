import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { DeleteAccountForm } from "@/components/forms/delete-account-form";
import { LogoutCard } from "@/components/forms/logout-card";
import { MfaSettings } from "@/components/forms/mfa-settings";
import { ProfileForm } from "@/components/forms/profile-form";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { requireAuthContext } from "@/lib/queries/session";

async function SettingsContent() {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { user, profile } = await requireAuthContext();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Pengaturan</h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Kelola profil, preferensi mata uang, keamanan MFA, dan akun kamu.
        </p>
      </div>

      <ProfileForm
        email={user.email ?? ""}
        fullName={profile?.full_name ?? ""}
        defaultCurrency={profile?.default_currency ?? "IDR"}
        locale={profile?.locale ?? "id-ID"}
        timezone={profile?.timezone ?? "Asia/Jakarta"}
      />

      <MfaSettings />

      <LogoutCard />

      <DeleteAccountForm />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <SettingsContent />
    </Suspense>
  );
}
