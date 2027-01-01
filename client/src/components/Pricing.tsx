"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const pricingTiers = [
  {
    title: "Hobby",
    description: "For personal projects and exploration.",
    priceMonthly: "₹0",
    priceAnnually: "₹0",
    buttonText: "Start for free",
    buttonVariant: "outline",
    popular: false,
    features: [
      { text: "1 monitor", included: true },
      { text: "Checks every 24 hours", included: true },
      { text: "7 days history retention", included: true },
      { text: "In-App Alerts", included: true },
      { text: "Visual selector tool", included: true },
      { text: "JavaScript rendering", included: false },
      { text: "Proxy rotation", included: false },
      { text: "Email & Webhooks", included: false },
    ],
  },
  {
    title: "Pro",
    description: "For small teams and startups.",
    priceMonthly: "₹499",
    priceAnnually: "₹399",
    buttonText: "Get Pro",
    buttonVariant: "outline",
    popular: false,
    features: [
      { text: "15 monitors", included: true },
      { text: "Checks every hour", included: true },
      { text: "30 days history retention", included: true },
      { text: "In-App & Email Alerts", included: true },
      { text: "Visual selector tool", included: true },
      { text: "JavaScript rendering", included: true },
      { text: "Proxy rotation", included: false },
      { text: "Webhooks & Discord", included: false },
    ],
  },
  {
    title: "Premium",
    description: "For demanding workflows and power users.",
    priceMonthly: "₹999",
    priceAnnually: "₹799",
    buttonText: "Get Premium",
    buttonVariant: "default",
    popular: true,
    features: [
      { text: "75 monitors", included: true },
      { text: "Checks every 5 minutes", included: true },
      { text: "90 days history retention", included: true },
      { text: "All Alerts + Webhooks", included: true },
      { text: "Visual selector tool", included: true },
      { text: "JavaScript rendering", included: true },
      { text: "Proxy rotation", included: true },
      { text: "Priority Support", included: true },
    ],
  },
];

interface PricingProps {
  className?: string;
}

const Pricing = ({ className }: PricingProps) => {
  const [isAnnual, setIsAnnual] = useState(false);

  return (
    <section className={cn("pb-8", className)}>
        <div>
          <div className="flex items-center space-x-4">
            <Label htmlFor="billing-toggle" className={cn(!isAnnual && "font-bold")}>Monthly</Label>
            <Switch
              id="billing-toggle"
              checked={isAnnual}
              onCheckedChange={setIsAnnual}
            />
            <Label htmlFor="billing-toggle" className={cn(isAnnual && "font-bold")}>Annually (Save up to 20%)</Label>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 pt-8 md:grid-cols-3 md:gap-6">
          {pricingTiers.map((tier) => (
            <Card 
              key={tier.title} 
              className={cn("flex flex-col justify-between", tier.popular && "border-primary shadow-xl")}
            >
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-2xl">{tier.title}</CardTitle>
                    {tier.popular && (
                      <Badge variant="default" className="">Most popular</Badge>
                    )}
                  </div>
                  <CardDescription className="pt-1.5">{tier.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold">
                        {isAnnual ? tier.priceAnnually : tier.priceMonthly}
                    </span>
                    <span className="text-muted-foreground font-medium">/month</span>
                  </div>
                  <ul className="space-y-2">
                    {tier.features.map((feature, i) => (
                      <li key={i} className="flex items-center gap-3">
                        {feature.included ? (
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-primary">
                            <Check className="h-4 w-4 text-primary-foreground" />
                          </div>
                        ) : (
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-muted">
                            <X className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                        <span className={cn("text-sm", !feature.included && "text-muted-foreground ")}>
                          {feature.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </div>
              <CardFooter>
                <Button 
                  className="w-full" 
                  variant={tier.buttonVariant as "default" | "outline"}
                >
                  {tier.buttonText}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
    </section>
  );
};

export { Pricing };
