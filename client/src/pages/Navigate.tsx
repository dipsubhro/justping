import { useLayoutEffect } from "react"
import { AppSidebar } from "@/components/app-sidebar"
import {
    SidebarProvider,
    SidebarTrigger,
    SidebarInset,
} from "@/components/ui/sidebar"
import { Outlet, useLocation } from "react-router-dom"
import { ThemeToggle } from "@/components/ThemeToggle"
import { ProfileButton } from "@/components/ProfileButton"

const titles: Record<string, string> = {
    "/navigate/dashboard": "Dashboard",
    "/navigate/monitors": "Monitors",
    "/navigate/alerts": "Alerts",
    "/navigate/pinning": "New monitor",
    "/navigate/billing": "Billing",
    "/navigate/analytics": "Analytics",
    "/navigate/integrations": "Integrations",
}

export default function Navigate() {
    const location = useLocation();

    // On <html> so menus and dialogs, which render outside this tree, get it too.
    useLayoutEffect(() => {
        document.documentElement.classList.add("soft");
        return () => document.documentElement.classList.remove("soft");
    }, []);

    return (
        <SidebarProvider className="h-screen w-screen overflow-hidden">
            <AppSidebar />
            <SidebarInset className="flex flex-col flex-1 h-full overflow-hidden">
                <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-sidebar px-4">
                    <SidebarTrigger className="-ml-1" />
                    <div className="h-5 w-px bg-border mx-2" />
                    <nav className="flex items-center gap-2 text-sm flex-1">
                        <span className="font-bold text-foreground">{titles[location.pathname]}</span>
                    </nav>
                    <ThemeToggle />
                    <ProfileButton />
                </header>
                <div className="flex-1 flex flex-col overflow-y-auto min-w-0">
                    <Outlet />
                </div>
            </SidebarInset>
        </SidebarProvider>
    );
}
