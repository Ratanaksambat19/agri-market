import { RequireAccess } from "@/access";
import { NoAccessScreen } from "@/components/NoAccessScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";

export default function Page() {
  return (
    <RequireAccess action="profile.edit" fallback={<NoAccessScreen />}>
      <ProfileScreen />
    </RequireAccess>
  );
}
