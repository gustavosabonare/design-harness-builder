// react-shadcn-tailwind reference for the generic "topbar" skeleton.
// Place it at @/components/layout/app-shell.tsx. Pages render inside <AppShell>.
import type { ReactNode } from "react"
import { Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

export type NavItem = { label: string; href: string }

type AppShellProps = {
  brand: ReactNode
  nav: NavItem[]
  activeHref?: string
  actions?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

export function AppShell({ brand, nav, activeHref, actions, footer, children }: AppShellProps) {
  const link = (item: NavItem, extra?: string) => (
    <a
      key={item.href}
      href={item.href}
      aria-current={item.href === activeHref ? "page" : undefined}
      className={cn("type-subheading text-foreground hover:text-muted-foreground", item.href === activeHref && "underline", extra)}
    >
      {item.label}
    </a>
  )

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-page items-center gap-4 px-6 lg:px-gutter">
          <div className="shrink-0">{brand}</div>
          <nav aria-label="Main" className="hidden flex-1 justify-center gap-6 lg:flex">
            {nav.map((item) => link(item))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {actions}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <nav aria-label="Main" className="mt-8 flex flex-col gap-4 px-6">
                  {nav.map((item) => link(item, "type-heading"))}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main id="content" className="flex-1">
        {children}
      </main>

      {footer && <footer className="border-t border-border">{footer}</footer>}
    </div>
  )
}
