import type { TextPreset } from "@solo-ledger/shared";
import type { SubmitEvent } from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Container } from "@/components/layout/container";
import { PaymentTermsSelect } from "@/components/shared/payment-terms-select";
import { TextPresetManager } from "@/components/shared/text-preset-manager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { settingsQueryOptions, useUpdateSettingsMutation } from "@/lib/queries";

export const Route = createFileRoute("/settings")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Settings | SoloLedger" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: settings } = useSuspenseQuery(settingsQueryOptions());
  const updateSettings = useUpdateSettingsMutation();

  const [fullName, setFullName] = useState(settings.fullName);
  const [company, setCompany] = useState(settings.company ?? "");
  const [email, setEmail] = useState(settings.email);
  const [phone, setPhone] = useState(settings.phone ?? "");
  const [taxId, setTaxId] = useState(settings.taxId ?? "");
  const [addressLine1, setAddressLine1] = useState(settings.addressLine1 ?? "");
  const [city, setCity] = useState(settings.city ?? "");
  const [state, setState] = useState(settings.state ?? "");
  const [postalCode, setPostalCode] = useState(settings.postalCode ?? "");
  const [taxRatePercent, setTaxRatePercent] = useState(
    String(settings.defaultTaxRateBps / 100),
  );
  const [paymentTermsDays, setPaymentTermsDays] = useState<number>(
    settings.defaultPaymentTermsDays,
  );
  const [paymentInstructions, setPaymentInstructions] = useState(
    settings.paymentInstructions ?? "",
  );
  const [defaultPaymentTerms, setDefaultPaymentTerms] = useState(
    settings.defaultPaymentTerms ?? "",
  );
  const [paymentInstructionPresets, setPaymentInstructionPresets] = useState<TextPreset[]>(
    settings.paymentInstructionPresets ?? [],
  );
  const [paymentTermPresets, setPaymentTermPresets] = useState<TextPreset[]>(
    settings.paymentTermPresets ?? [],
  );

  function handleInstructionPresetsChange(next: TextPreset[]) {
    setPaymentInstructionPresets(next);
    const defaultPreset = next.find(p => p.isDefault);
    if (defaultPreset) {
      setPaymentInstructions(defaultPreset.content);
    }
  }

  function handleTermPresetsChange(next: TextPreset[]) {
    setPaymentTermPresets(next);
    const defaultPreset = next.find(p => p.isDefault);
    if (defaultPreset) {
      setDefaultPaymentTerms(defaultPreset.content);
    }
  }

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();

    const parsedPercent = Number(taxRatePercent);
    const defaultTaxRateBps = Number.isFinite(parsedPercent)
      ? Math.round(parsedPercent * 100)
      : 3000;

    updateSettings.mutate(
      {
        fullName: fullName.trim(),
        company: company.trim() || null,
        email: email.trim(),
        phone: phone.trim() || null,
        taxId: taxId.trim() || null,
        addressLine1: addressLine1.trim() || null,
        city: city.trim() || null,
        state: state.trim() || null,
        postalCode: postalCode.trim() || null,
        defaultTaxRateBps,
        defaultPaymentTermsDays: paymentTermsDays,
        paymentInstructions: paymentInstructions.trim() || null,
        defaultPaymentTerms: defaultPaymentTerms.trim() || null,
        paymentInstructionPresets,
        paymentTermPresets,
      },
      {
        onSuccess: () => {
          toast.success("Settings saved");
        },
        onError: () => {
          toast.error("Failed to save settings");
        },
      },
    );
  }

  return (
    <Container>
      <div className="pb-8">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Sender profile stamped onto generated invoices and default 1099 tax reserve settings
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Business & Contact Details */}
        <section className="space-y-4 rounded-lg border bg-card p-6">
          <h2 className="text-base font-semibold">Sender Profile</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Full Name</label>
              <Input
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Jane Doe"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Company / DBA (Optional)
              </label>
              <Input
                value={company}
                onChange={e => setCompany(e.target.value)}
                placeholder="Doe Consulting LLC"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Email</label>
              <Input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="jane@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Phone (Optional)</label>
              <Input
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="(555) 123-4567"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                EIN / Tax ID (Optional)
              </label>
              <Input
                value={taxId}
                onChange={e => setTaxId(e.target.value)}
                placeholder="XX-XXXXXXX"
              />
            </div>
          </div>
        </section>

        {/* Address */}
        <section className="space-y-4 rounded-lg border bg-card p-6">
          <h2 className="text-base font-semibold">Business Address</h2>

          <div className="grid gap-4 sm:grid-cols-6">
            <div className="space-y-1.5 sm:col-span-6">
              <label className="text-xs font-medium text-muted-foreground">Street Address</label>
              <Input
                value={addressLine1}
                onChange={e => setAddressLine1(e.target.value)}
                placeholder="123 Main St, Suite 400"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <label className="text-xs font-medium text-muted-foreground">City</label>
              <Input
                value={city}
                onChange={e => setCity(e.target.value)}
                placeholder="San Francisco"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <label className="text-xs font-medium text-muted-foreground">State</label>
              <Input
                value={state}
                onChange={e => setState(e.target.value)}
                placeholder="CA"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Postal Code</label>
              <Input
                value={postalCode}
                onChange={e => setPostalCode(e.target.value)}
                placeholder="94105"
              />
            </div>
          </div>
        </section>

        {/* Invoice & Tax Defaults */}
        <section className="space-y-6 rounded-lg border bg-card p-6">
          <h2 className="text-base font-semibold">Invoice &amp; 1099 Tax Defaults</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Default Tax Reserve (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="0"
                max="100"
                value={taxRatePercent}
                onChange={e => setTaxRatePercent(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Default Payment Terms
              </label>
              <PaymentTermsSelect
                value={paymentTermsDays}
                onChange={setPaymentTermsDays}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                Default Payment Instructions (
                {"{{PAYMENT_INSTRUCTIONS}}"}
                )
              </label>
              <Textarea
                rows={3}
                value={paymentInstructions}
                onChange={e => setPaymentInstructions(e.target.value)}
                placeholder={"ACH Routing: ...\nAccount: ...\nZelle: jane@example.com"}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                Default Payment Terms Text (
                {"{{PAYMENT_TERMS}}"}
                {" "}
                — supports
                {" "}
                {"{{DAYS}}"}
                ,
                {" "}
                {"{{DUE_DATE}}"}
                ,
                {" "}
                {"{{INVOICE_NUMBER}}"}
                )
              </label>
              <Textarea
                rows={2}
                value={defaultPaymentTerms}
                onChange={e => setDefaultPaymentTerms(e.target.value)}
                placeholder="Payment is due within {{DAYS}} days from the issue date of this invoice."
              />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <TextPresetManager
              title="Payment Instruction Presets"
              description="Save multiple payment methods (ACH, Wire, Zelle) to pick per client or invoice."
              placeholderLabel="Preset name (e.g., Domestic ACH)"
              placeholderContent={"ACH Routing: 111000025\nAccount: 987654321"}
              presets={paymentInstructionPresets}
              onChange={handleInstructionPresetsChange}
            />

            <TextPresetManager
              title="Payment Terms Presets"
              description="Save reusable terms templates with {{DAYS}}, {{DUE_DATE}}, or {{INVOICE_NUMBER}}."
              placeholderLabel="Preset name (e.g., Standard Net Terms)"
              placeholderContent="Payment is due within {{DAYS}} days from the issue date of this invoice."
              presets={paymentTermPresets}
              onChange={handleTermPresetsChange}
            />
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" disabled={updateSettings.isPending}>
            {updateSettings.isPending ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </form>
    </Container>
  );
}
