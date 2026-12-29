import { Badge } from '@/components/ui/badge';
import { Pricing } from '@/components/Pricing';

export default function Billing() {
    return (
        <div className="app-page max-w-6xl">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Compare plans and choose the right monitoring capacity.
                    </p>
                </div>
                <Badge variant="outline" className="border-primary/25 bg-primary/10 px-3 py-1 text-primary">
                    Monthly and annual pricing
                </Badge>
            </div>

            <div className="w-full">
                <Pricing />
            </div>
        </div>
    );
}
