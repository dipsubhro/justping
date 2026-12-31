import { useEffect, useState } from "react"
import {
    Home,
    Monitor,
    Pin,
    BarChart,
    Bell,
    Plug,
    CreditCard,
    LogOut
} from "lucide-react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { authClient } from "@/lib/auth-client"
import { fetchAlerts, type Alert } from "@/api/alerts"
import { useDemo } from "@/context/DemoContext"

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar"

// Menu items grouped structure
const mainItems = [
    { title: "Dashboard", url: "/navigate/dashboard", icon: Home },
    { title: "Monitors", url: "/navigate/monitors", icon: Monitor },
    { title: "Create Monitor", url: "/navigate/pinning", icon: Pin },
    { title: "Analytics", url: "/navigate/analytics", icon: BarChart },
    { title: "Alerts", url: "/navigate/alerts", icon: Bell },
    { title: "Integrations", url: "/navigate/integrations", icon: Plug },
]

const footerItems = [
    { title: "Pricing", url: "/navigate/billing", icon: CreditCard },
    { title: "Sign Out", url: "#", icon: LogOut },
]

export function AppSidebar() {
    const navigate = useNavigate()
    const location = useLocation()
    const pathname = location.pathname

    const { isDemoMode, demoAlerts } = useDemo()
    const [hasUnreadAlerts, setHasUnreadAlerts] = useState(false)

    useEffect(() => {
        const checkAlerts = async () => {
            try {
                let currentAlerts: Alert[] = [];
                if (isDemoMode) {
                    currentAlerts = demoAlerts;
                } else {
                    currentAlerts = await fetchAlerts();
                }
                setHasUnreadAlerts(currentAlerts.some((a: Alert) => !a.checked));
            } catch (err) {
                console.error("Failed to fetch alerts for sidebar indicator", err);
            }
        };

        checkAlerts();
    }, [isDemoMode, demoAlerts, pathname]);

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
                    className="mx-2 mb-2 block rounded-lg p-4 transition-colors hover:bg-accent/50 group-data-[collapsible=icon]:hidden"
                >
                    <div className="flex items-center gap-2 px-2">
                        <Bell className="h-5 w-5 text-primary" />
                        <span className="text-lg font-bold">JustPing</span>
                    </div>
                </Link>

                <SidebarGroup className="group-data-[collapsible=icon]:px-0">
                    <SidebarGroupLabel>Main Navigation</SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                            {mainItems.map((item) => (
                                <SidebarMenuItem key={item.title}>
                                    <SidebarMenuButton 
                                        asChild
                                        isActive={pathname === item.url || (item.url === "/navigate" && pathname === "/navigate/dashboard")}
                                        tooltip={item.title}
                                    >
                                        <Link to={item.url}>
                                            <div className="relative flex items-center justify-center">
                                                <item.icon />
                                                {item.title === "Alerts" && hasUnreadAlerts && (
                                                    <span className="absolute -top-1 -right-1 flex h-2 w-2">
                                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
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
                            {item.title === "Sign Out" ? (
                                <SidebarMenuButton
                                    onClick={handleSignOut}
                                    className="cursor-pointer text-red-500 hover:bg-red-50 hover:text-red-600"
                                    tooltip={item.title}
                                >
                                    <item.icon />
                                    <span className={menuItemLabelClassName}>{item.title}</span>
                                </SidebarMenuButton>
                            ) : (
                                <SidebarMenuButton asChild tooltip={item.title}>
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
