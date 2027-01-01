import { PageHeader } from "@/components/PageHeader";
import { Pricing } from "@/components/Pricing";

export default function Billing() {
    return (
        <div className="app-page">
            <PageHeader title="Billing" description="Compare plans and choose the right monitoring capacity." />
            <Pricing />
        </div>
    );
}
