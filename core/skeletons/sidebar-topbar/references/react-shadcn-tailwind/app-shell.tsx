// react-shadcn-tailwind reference for the generic "sidebar-topbar" skeleton.
// Uses the shadcn Sidebar block (npx shadcn@latest add sidebar breadcrumb).
// Place it at @/components/layout/app-shell.tsx. Pages render inside <AppShell>.
import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"

export type NavGroup = { label: string; items: { label: string; href: string; icon: LucideIcon }[] }
export type Crumb = { label: string; href?: string }

type AppShellProps = {
  brand: ReactNode
  nav: NavGroup[]
  activeHref?: string
  breadcrumb?: Crumb[]
  actions?: ReactNode
  account?: ReactNode
  children: ReactNode
}

export function AppShell({ brand, nav, activeHref, breadcrumb = [], actions, account, children }: AppShellProps) {
  return (
    <SidebarProvider>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">
        Skip to content
      </a>
      <Sidebar collapsible="icon" aria-label="Main">
        <SidebarHeader>{brand}</SidebarHeader>
        <SidebarContent>
          {nav.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarMenu>
                {group.items.map(({ label, href, icon: Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton asChild isActive={href === activeHref} tooltip={label}>
                      <a href={href} aria-current={href === activeHref ? "page" : undefined}>
                        <Icon />
                        <span>{label}</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </SidebarContent>
        {account && <SidebarFooter>{account}</SidebarFooter>}
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background px-4">
          <SidebarTrigger aria-label="Toggle sidebar" />
          <Separator orientation="vertical" className="mx-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              {breadcrumb.map((c, i) => (
                <span key={c.label} className="contents">
                  {i > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>
                    {c.href && i < breadcrumb.length - 1 ? (
                      <BreadcrumbLink href={c.href}>{c.label}</BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage>{c.label}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </span>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </header>
        <main id="content" className="flex-1 p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
