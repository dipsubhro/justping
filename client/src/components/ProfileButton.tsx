import { useState } from "react"
import { User, LogOut, Mail, AtSign } from "lucide-react"
import { authClient } from "@/lib/auth-client"
import { useNavigate } from "react-router-dom"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AuthModal } from "@/components/AuthModal"

interface UserData {
    id: string
    name: string
    email: string
    image?: string | null
}

// Helper to get initials from name
function getInitials(name: string): string {
    if (!name) return "U"
    const parts = name.trim().split(" ")
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return name.slice(0, 2).toUpperCase()
}

export function ProfileButton() {
    // Use the reactive session hook instead of manual fetching
    const { data: session, isPending } = authClient.useSession()
    const user = session?.user as UserData | undefined
    
    const [signInOpen, setSignInOpen] = useState(false)
    const navigate = useNavigate()

    const handleSignOut = async () => {
        await authClient.signOut()
        navigate("/")
    }

    // Render avatar content (image or initials)
    const renderAvatar = () => {
        if (user?.image) {
            return (
                <img
                    src={user.image}
                    alt={user.name || "Profile"}
                    className="w-full h-full object-cover"
                />
            )
        }
        
        if (user?.name) {
            return (
                <div className="flex h-full w-full items-center justify-center bg-primary text-sm font-extrabold text-primary-foreground">
                    {getInitials(user.name)}
                </div>
            )
        }

        // Default placeholder avatar
        return (
            <div className="w-full h-full flex items-center justify-center bg-secondary text-foreground">
                <User className="w-4 h-4" />
            </div>
        )
    }

    if (isPending) {
        return (
            <div className="h-9 w-9 border bg-muted animate-pulse" />
        )
    }

    // User is not signed in
    if (!user) {
        return (
            <>
                <button
                    onClick={() => setSignInOpen(true)}
                    className="h-9 w-9 overflow-hidden rounded-md border shadow-sm transition-[transform,box-shadow] duration-100 hover:translate-x-[var(--lift)] hover:translate-y-[var(--lift)] hover:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    aria-label="Sign In"
                >
                    {renderAvatar()}
                </button>

                <AuthModal open={signInOpen} onOpenChange={setSignInOpen} />
            </>
        )
    }

    // User is signed in - show dropdown
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    className="h-9 w-9 overflow-hidden rounded-md border shadow-sm transition-[transform,box-shadow] duration-100 hover:translate-x-[var(--lift)] hover:translate-y-[var(--lift)] hover:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    aria-label="User Menu"
                >
                    {renderAvatar()}
                </button>
            </DropdownMenuTrigger>
            
            <DropdownMenuContent align="end" className="w-72 p-0">
                {/* User info header */}
                <div className="p-4 border-b border-border bg-secondary">
                    <div className="flex items-center gap-3">
                        <div className="h-12 w-12 overflow-hidden border">
                            {renderAvatar()}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground truncate">
                                {user.name || "User"}
                            </p>
                            <p className="text-sm text-muted-foreground truncate">
                                {user.email}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Account details */}
                <div className="p-2">
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground uppercase tracking-wide px-2 py-1">
                        Account Details
                    </DropdownMenuLabel>
                    
                    <div className="space-y-1 mt-1">
                        <div className="flex items-center gap-3 px-2 py-2 rounded-md text-sm">
                            <AtSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                                <p className="text-xs text-muted-foreground">Username</p>
                                <p className="font-medium truncate">{user.name || "Not set"}</p>
                            </div>
                        </div>
                        
                        <div className="flex items-center gap-3 px-2 py-2 rounded-md text-sm">
                            <Mail className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                                <p className="text-xs text-muted-foreground">Email</p>
                                <p className="font-medium truncate">{user.email}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <DropdownMenuSeparator />

                <div className="p-2">
                    <DropdownMenuItem
                        onClick={handleSignOut}
                        className="text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
                    >
                        <LogOut className="mr-2 h-4 w-4" />
                        Sign out
                    </DropdownMenuItem>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
