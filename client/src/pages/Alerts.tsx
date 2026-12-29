import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertCircle, Bell, CheckCircle2, Loader2 } from "lucide-react";
import { fetchAlerts, markAlertsAsChecked, shotSrc, type Alert } from "@/api/alerts";
import { useDemo } from "@/context/DemoContext";

/**
 * Before / after / diff thumbnails for a visual-diff alert.
 *
 * Screenshots are owner-scoped on the API, so the browser must send the session
 * cookie. Same-origin in production; in development the API is on another port,
 * which is why these need crossOrigin credentials.
 */
function AlertShots({ alert }: { alert: Alert }) {
    const panes = [
        { label: "Before", src: shotSrc(alert.beforeUrl) },
        { label: "After", src: shotSrc(alert.afterUrl) },
        { label: "Diff", src: shotSrc(alert.diffUrl) },
    ].filter((pane): pane is { label: string; src: string } => Boolean(pane.src));

    if (panes.length === 0) return null;

    return (
        <div className="grid gap-3 sm:grid-cols-3">
            {panes.map((pane) => (
                <figure key={pane.label} className="space-y-1.5">
                    <figcaption className="text-[0.7rem] font-medium uppercase tracking-wider text-muted-foreground/70">
                        {pane.label}
                    </figcaption>
                    <a
                        href={pane.src}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-lg border border-white/10 bg-white/[0.02]"
                    >
                        <img
                            src={pane.src}
                            alt={`${pane.label} screenshot of the monitored element`}
                            loading="lazy"
                            crossOrigin="use-credentials"
                            className="h-36 w-full object-cover object-top"
                        />
                    </a>
                </figure>
            ))}
        </div>
    );
}

export default function Alerts() {
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { isDemoMode, demoAlerts } = useDemo();

    useEffect(() => {
        const loadAlerts = async () => {
            try {
                setLoading(true);
                
                if (isDemoMode) {
                    // Simulate network delay
                    await new Promise(resolve => setTimeout(resolve, 600));
                    setAlerts(demoAlerts);
                    setLoading(false);
                    return;
                }

                // Fetch alerts
                const data = await fetchAlerts();
                setAlerts(data);
                
                // Mark as checked when page opens (fire and forget)
                if (data.some(a => !a.checked)) {
                    markAlertsAsChecked().catch(console.error);
                }
            } catch (err) {
                setError(err instanceof Error ? err.message : "Failed to load alerts");
            } finally {
                setLoading(false);
            }
        };

        loadAlerts();
    }, [isDemoMode]);

    // Format relative time
    const formatRelativeTime = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return "Just now";
        if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        return date.toLocaleDateString();
    };

    // Alert heading: prefer the monitor's name, fall back to the watched URL.
    const getAlertTitle = (alert: Alert) => {
        if (alert.monitorName) return alert.monitorName;
        if (alert.url) return `Change on ${alert.url}`;

        // Legacy webhook alerts.
        const payload = alert.payload;
        if (payload?.watch_title) return String(payload.watch_title);
        if (payload?.watch_url) return `Change on ${String(payload.watch_url)}`;
        return "Monitor Alert";
    };

    // Describe how much of the pinned element changed.
    const getAlertMessage = (alert: Alert) => {
        if (alert.sizeChanged) {
            return "The pinned element changed size.";
        }
        if (typeof alert.diffRatio === "number" && alert.diffRatio > 0) {
            const pct = alert.diffRatio * 100;
            const shown = pct < 0.01 ? "<0.01" : pct.toFixed(2);
            return `${shown}% of the pinned element changed.`;
        }

        // Legacy webhook alerts.
        const payload = alert.payload;
        if (payload?.diff) return `Content changed: ${String(payload.diff).slice(0, 150)}...`;
        if (payload?.current_snapshot) {
            const snapshot = String(payload.current_snapshot);
            return snapshot.length > 150 ? `${snapshot.slice(0, 150)}...` : snapshot;
        }
        return "A change was detected on the monitored page.";
    };

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="h-full flex flex-col items-center justify-center gap-4 p-4">
                <AlertCircle className="h-12 w-12 text-destructive" />
                <p className="text-muted-foreground">{error}</p>
            </div>
        );
    }

    return (
        <div className="app-page max-w-5xl">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight">Alerts</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Review recent notifications from your monitors.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-primary/25 bg-primary/10 px-3 py-1 text-primary">
                        {alerts.filter((alert) => !alert.checked).length} unread
                    </Badge>
                    <Badge variant="outline" className="border-white/10 bg-white/[0.03] px-3 py-1 text-foreground/75">
                        {alerts.length} total
                    </Badge>
                </div>
            </div>

            {alerts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
                    <div className="rounded-full bg-muted p-4">
                        <Bell className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-lg">No alerts yet</h3>
                        <p className="text-muted-foreground text-sm mt-1">
                            When a monitored page changes, you'll see alerts here.
                        </p>
                    </div>
                </div>
            ) : (
                <ScrollArea className="flex-1 -mx-4 px-4">
                    <div className="space-y-4 pb-8">
                        {alerts.map((alert) => (
                            <Card
                                key={alert._id}
                                className={`p-4 flex flex-col gap-4 hover:bg-secondary/10 transition-colors border-l-4 ${
                                    alert.checked ? 'opacity-70' : ''
                                }`}
                                style={{ borderLeftColor: '#3b82f6' }}
                            >
                                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                                    <div className="shrink-0 mt-1 sm:mt-0">
                                        {alert.checked ? (
                                            <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
                                        ) : (
                                            <Bell className="h-5 w-5 text-blue-500" />
                                        )}
                                    </div>
                                    <div className="flex-1 space-y-1">
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-semibold text-base">{getAlertTitle(alert)}</h3>
                                            {!alert.checked && (
                                                <Badge className="bg-blue-500/15 text-blue-600 border-blue-500/20">
                                                    New
                                                </Badge>
                                            )}
                                        </div>
                                        <p className="text-sm text-muted-foreground leading-relaxed">
                                            {getAlertMessage(alert)}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground/70">
                                            {alert.monitorName && (
                                                <>
                                                    <span className="flex items-center gap-1">
                                                        Monitor: <span className="font-medium text-foreground/80">{alert.monitorName}</span>
                                                    </span>
                                                    <span>•</span>
                                                </>
                                            )}
                                            {alert.selector && (
                                                <>
                                                    <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[0.7rem] text-foreground/75">
                                                        {alert.selector}
                                                    </code>
                                                    <span>•</span>
                                                </>
                                            )}
                                            <span>{formatRelativeTime(alert.receivedAt)}</span>
                                        </div>
                                    </div>
                                </div>

                                <AlertShots alert={alert} />
                            </Card>
                        ))}

                        <div className="text-center py-8 text-muted-foreground text-sm">
                            End of notifications
                        </div>
                    </div>
                </ScrollArea>
            )}
        </div>
    );
}
