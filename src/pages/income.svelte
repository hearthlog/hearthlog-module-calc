<script lang="ts">
    import { DataValue, HeaderGlance, Notice, PageDataStatus, PageHeader, PageSheet } from "@hearthlog/sdk/ui";
    import { providePageResource, tenant } from "@hearthlog/sdk/runtime";
    import { taxConfig } from "@hearthlog/czech";
    import { formatMoney, formatNumber } from "@hearthlog/sdk/format";
    import { calculatorById } from "../calculators.js";
    import {
        INCOME_DEFAULTS,
        calculateIncome,
        tariffCapStatus,
        validateIncomeInputs,
        type IncomeInputs,
    } from "../income.js";
    import { CalculatorDraft } from "../settings.svelte.js";
    import IncomeCalculator from "../components/IncomeCalculator.svelte";

    let { data: routeData } = $props();
    const resource = $derived(routeData.pageResource);
    providePageResource(() => resource);

    const draft = new CalculatorDraft<IncomeInputs>(calculatorById("income"), INCOME_DEFAULTS, validateIncomeInputs);

    $effect(() => {
        if (!resource.loading) draft.hydrate(resource.data);
    });
    $effect(() => draft.listen());

    const result = $derived(calculateIncome(draft.values));
    const cap = $derived(tariffCapStatus(result.annualRevenue));

    function money(value: number): string {
        return formatMoney(value, { decimals: "never" });
    }

    function rate(value: number): string {
        return `${formatNumber(value * 100, 1)} %`;
    }

    const meterColor = $derived(
        cap.tone === "negative"
            ? "var(--stor-negative)"
            : cap.tone === "warning"
                ? "var(--stor-warning)"
                : "var(--stor-accent)",
    );
</script>

<svelte:head><title>Income | Calculator | {tenant.title}</title></svelte:head>
<PageDataStatus {resource} />

<div class="stor-sheet-page">
    <PageHeader title="Calculator" class="stor-module-header max-md:sr-only">
        <HeaderGlance
            testId="income-cap-glance"
            title="Flat-rate tariff cap & assumptions"
            label="Flat-rate cap"
            value={`${formatNumber(cap.ratio * 100, 0)}%`}
            unit={cap.overBy > 0 ? "over 2M" : "of 2M"}
            tone={cap.tone}
            phoneLabel={cap.overBy > 0 ? "Over 2M cap" : "Take-home / mo"}
            phoneValue={money(result.takeHome)}
            phoneTone={cap.tone}
            width="380px"
        >
            <div class="space-y-4 text-sm">
                <div class="space-y-2">
                    <div class="flex items-baseline justify-between gap-3">
                        <span class="font-semibold text-[var(--stor-ink)]">Annual revenue vs cap</span>
                        <span class="text-xs font-semibold tabular-nums text-[var(--stor-muted-text)]">
                            {formatNumber(cap.ratio * 100, 0)} %
                        </span>
                    </div>
                    <div class="stor-calc-meter" role="progressbar" aria-valuemin={0} aria-valuemax={cap.cap} aria-valuenow={Math.round(cap.annualRevenue)}>
                        <div class="stor-calc-meter-fill" style:width={`${cap.fillRatio * 100}%`} style:background={meterColor}></div>
                    </div>
                    <div class="flex items-baseline justify-between gap-3 text-xs tabular-nums text-[var(--stor-muted-text)]">
                        <span><DataValue>{money(cap.annualRevenue)}</DataValue> / yr</span>
                        <span>Cap {money(cap.cap)}</span>
                    </div>
                    {#if cap.overBy > 0}
                        <Notice tone="negative">
                            Over the flat-rate expense cap by <strong class="tabular-nums"><DataValue>{money(cap.overBy)}</DataValue></strong>.
                        </Notice>
                    {:else if cap.tone === "warning"}
                        <Notice tone="warning">
                            <strong class="tabular-nums"><DataValue>{money(cap.remaining)}</DataValue></strong> remaining before the 2M cap.
                        </Notice>
                    {:else}
                        <p class="text-xs text-[var(--stor-muted-text)]">
                            <span class="font-medium tabular-nums text-[var(--stor-ink)]"><DataValue>{money(cap.remaining)}</DataValue></span>
                            remaining under the 2 000 000 Kč annual cap.
                        </p>
                    {/if}
                </div>

                <div class="pt-3 shadow-[inset_0_1px_0_var(--stor-border)]">
                    <p class="stor-section-title mb-2.5">Czech flat-rate assumptions</p>
                    <dl class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-xs">
                        <dt class="text-[var(--stor-muted-text)]">Expense allowance</dt>
                        <dd class="text-right font-medium tabular-nums text-[var(--stor-ink)]">{rate(taxConfig.flatRate)} up to {money(taxConfig.maxTariff)}</dd>
                        <dt class="text-[var(--stor-muted-text)]">Income tax</dt>
                        <dd class="text-right font-medium tabular-nums text-[var(--stor-ink)]">{rate(taxConfig.incomeTax)} less {money(taxConfig.incomeTaxDiscount)}/yr</dd>
                        <dt class="text-[var(--stor-muted-text)]">Social insurance</dt>
                        <dd class="text-right font-medium tabular-nums text-[var(--stor-ink)]">{rate(taxConfig.socialInsurance)} of {rate(taxConfig.socialInsuranceBase)}</dd>
                        <dt class="text-[var(--stor-muted-text)]">Medical insurance</dt>
                        <dd class="text-right font-medium tabular-nums text-[var(--stor-ink)]">{rate(taxConfig.medicalInsurance)} of {rate(taxConfig.medicalInsuranceBase)}</dd>
                    </dl>
                </div>
            </div>
        </HeaderGlance>
    </PageHeader>

    <PageSheet label="Income calculator">
        <IncomeCalculator {draft} />
    </PageSheet>
</div>
