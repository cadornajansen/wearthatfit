import { siteName } from "@/lib/site-metadata"
import { WorkspaceHeader } from "@/components/workspace-header"
import { WardrobeIcon } from "@/components/wardrobe-icon"
import { viewer } from "@/lib/backend/auth"
import { workspaceProfile } from "@/lib/backend/studio"

export const metadata = { title: `Discover — ${siteName}` }

export default async function Discover() {
  const user = await viewer()
  const profile = user ? await workspaceProfile(user) : null
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#f6f6f4] text-[#262825]">
      <WorkspaceHeader activePath="/discover" profile={profile} />
      <main className="min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:#91928d_transparent] overflow-y-auto">
        <div className="mx-auto max-w-[94rem] px-4 pt-9 pb-16 sm:px-8 lg:px-14">
          <h1 className="text-4xl font-semibold tracking-[-0.055em]">
            Discover
          </h1>
          <div className="mt-8 grid min-h-64 place-content-center justify-items-center gap-3 border-t border-black/10 text-neutral-600">
            <WardrobeIcon name="discover" size={28} />
            <p className="text-sm">Community looks are coming soon.</p>
          </div>
        </div>
      </main>
    </div>
  )
}
