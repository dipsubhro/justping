import { useEffect, useState } from "react"
import {
    LayoutDashboard,
    ScanEye,
    SquareMousePointer,
    BellRing,
    ChartColumn,
    CreditCard,
    Plug,
    LogOut
} from "lucide-react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { authClient } from "@/lib/auth-client"
import { fetchAlerts, type Alert } from "@/api/alerts"
import { Logo } from "@/components/Logo"

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar"

// Menu items grouped structure
const mainItems = [
    { title: "Dashboard", url: "/navigate/dashboard", icon: LayoutDashboard },
    { title: "Monitors", url: "/navigate/monitors", icon: ScanEye },
    { title: "New monitor", url: "/navigate/pinning", icon: SquareMousePointer },
    { title: "Analytics", url: "/navigate/analytics", icon: ChartColumn },
    { title: "Alerts", url: "/navigate/alerts", icon: BellRing },
    { title: "Integrations", url: "/navigate/integrations", icon: Plug },
]

const footerItems = [
    { title: "Billing", url: "/navigate/billing", icon: CreditCard },
    { title: "Sign out", url: "#", icon: LogOut },
]

export function AppSidebar() {
    const navigate = useNavigate()
    const location = useLocation()
    const pathname = location.pathname

    const [hasUnreadAlerts, setHasUnreadAlerts] = useState(false)

    useEffect(() => {
        const checkAlerts = async () => {
            try {
                const currentAlerts = await fetchAlerts();
                setHasUnreadAlerts(currentAlerts.some((a: Alert) => !a.checked));
            } catch (err) {
                console.error("Failed to fetch alerts for sidebar indicator", err);
            }
        };

        checkAlerts();
    }, [pathname]);

    const handleSignOut = async () => {
        await authClient.signOut()
        navigate('/')
    }

    const menuItemLabelClassName = "group-data-[collapsible=icon]:hidden"

    return (
        <Sidebar collapsible="icon">
            <SidebarContent className="group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                {/* Logo Section */}
                <Link
                    to="/"
                    className="mx-2 mt-2 block rounded-lg px-2 py-3 transition-colors hover:bg-accent/50 group-data-[collapsible=icon]:hidden"
                >
                    <Logo />
                </Link>

                <SidebarGroup className="group-data-[collapsible=icon]:px-0">
                                        <SidebarGroupContent>
                        <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                            {mainItems.map((item) => (
                                <SidebarMenuItem key={item.title}>
                                    <SidebarMenuButton 
                                        asChild
                                        isActive={pathname === item.url}
                                        tooltip={item.title}
                                    >
                                        <Link to={item.url}>
                                            <div className="relative flex items-center justify-center">
                                                <item.icon className="size-4" />
                                                {item.title === "Alerts" && hasUnreadAlerts && (
                                                    <span className="absolute -top-1 -right-1 flex h-2 w-2">
                                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-changed opacity-75"></span>
                                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-changed"></span>
                                                    </span>
                                                )}
                                            </div>
                                            <span className={menuItemLabelClassName}>{item.title}</span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter className="group-data-[collapsible=icon]:px-0">
                <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                    {footerItems.map((item) => (
                        <SidebarMenuItem key={item.title}>
                            {item.title === "Sign out" ? (
                                <SidebarMenuButton
                                    onClick={handleSignOut}
                                    className="cursor-pointer "
                                    tooltip={item.title}
                                >
                                    <item.icon />
                                    <span className={menuItemLabelClassName}>{item.title}</span>
                                </SidebarMenuButton>
                            ) : (
                                <SidebarMenuButton asChild isActive={pathname === item.url} tooltip={item.title}>
                                    <Link to={item.url}>
                                        <item.icon />
                                        <span className={menuItemLabelClassName}>{item.title}</span>
                                    </Link>
                                </SidebarMenuButton>
                            )}
                        </SidebarMenuItem>
                    ))}
                </SidebarMenu>
            </SidebarFooter>
        </Sidebar>
    )
}
