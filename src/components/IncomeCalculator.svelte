<script lang="ts">
    import { Amount, ChoiceChips, DataValue, Field, Input, Notice, SegmentedControl } from "@hearthlog/sdk/ui";
    import { addMonths, format } from "date-fns";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { appClock } from "@hearthlog/sdk/runtime";
    import { getWorkingDays } from "@hearthlog/czech";
    import { formatMoney, formatNumber } from "@hearthlog/sdk/format";
    import IconMinus from "~icons/mdi/minus";
    import IconPlus from "~icons/mdi/plus";
    import {
        calculateIncome,
        tariffCapStatus,
        type IncomeInputs,
        type IncomeShareId,
    } from "../income.js";
    import type { CalculatorDraft } from "../settings.svelte.js";

    let { draft }: { draft: CalculatorDraft<IncomeInputs> } = $props();

    type Period = "month" | "year";
    let period = $state<Period>(page.url.searchParams.get("period") === "year" ? "year" : "month");
    let activeShare = $state<IncomeShareId | null>(null);

    function selectPeriod(value: Period): void {
        period = value;
        const url = new URL(window.location.href);
        if (value === "year") url.searchParams.set("period", value);
        else url.searchParams.delete("period");
        goto(url, { shallow: true, replace: true, state: page.state });
    }

    const today = appClock.now();
    const nextMonth = addMonths(today, 1);
    const thisMonthWorkdays = getWorkingDays(today.getFullYear(), today.getMonth()).filter((day) => day.isWorkingDay).length;
    const nextMonthWorkdays = getWorkingDays(nextMonth.getFullYear(), nextMonth.getMonth()).filter((day) => day.isWorkingDay).length;
    const thisMonthShort = format(today, "MMM");
    const nextMonthShort = format(nextMonth, "MMM");

    const dayPresets = $derived.by(() => {
        const list: { value: number; label: string }[] = [
            { value: thisMonthWorkdays, label: `${thisMonthShort} (${thisMonthWorkdays}d)` },
        ];
        if (nextMonthWorkdays !== thisMonthWorkdays) {
            list.push({ value: nextMonthWorkdays, label: `${nextMonthShort} (${nextMonthWorkdays}d)` });
        }
        if (!list.some((item) => item.value === 20)) {
            list.push({ value: 20, label: "20d" });
        }
        return list;
    });

    const rateNudges = [-1000, -500, 500, 1000] as const;

    function setDays(value: number): void {
        draft.values.mdCount = Math.max(0, Math.round(value * 2) / 2);
        draft.flush();
    }

    function nudgeDays(delta: number): void {
        setDays((Number(draft.values.mdCount) || 0) + delta);
    }

    function nudgeRate(delta: number): void {
        const current = Number(draft.values.mdRate) || 0;
        draft.values.mdRate = Math.max(0, current + delta);
        draft.flush();
    }

    const result = $derived(calculateIncome(draft.values));
    const cap = $derived(tariffCapStatus(result.annualRevenue));
    const mobileScale = $derived(period === "year" ? 12 : 1);
    const keepPerHundred = $derived(result.monthlyRevenue > 0 ? (result.takeHome / result.monthlyRevenue) * 100 : 0);

    const shareColors: Record<IncomeShareId, string> = {
        net: "--stor-positive",
        incomeTax: "--stor-chart-income-tax",
        socialInsurance: "--stor-chart-social-insurance",
        medicalInsurance: "--stor-chart-medical-insurance",
    };

    let recentlySaved = $state(false);
    let lastStatus = $state(draft.status);
    $effect(() => {
        const current = draft.status;
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (lastStatus === "saving" && current === "saved") {
            recentlySaved = true;
            timer = setTimeout(() => (recentlySaved = false), 1600);
        } else if (current !== "saved") {
            recentlySaved = false;
        }
        lastStatus = current;
        return () => clearTimeout(timer);
    });

    function money(value: number): string {
        return formatMoney(value, { decimals: "never" });
    }

    function percent(share: number): string {
        return `${formatNumber(share * 100, 1)} %`;
    }

    function nudgeLabel(delta: number): string {
        return delta > 0 ? `+${formatNumber(delta)}` : `−${formatNumber(Math.abs(delta))}`;
    }
</script>

<div class="stor-calc-scroll px-4 py-5 sm:px-7 sm:py-6">
    <div class="mx-auto max-w-4xl space-y-6">
        <!-- Hero figure: immediately visible above inputs on phones and desktop -->
        <section aria-label="Take-home summary">
            <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                    <p class="stor-section-title">Take-home per month</p>
                    <p class="stor-calc-hero mt-1 text-[var(--stor-ink)]">
                        <DataValue><Amount value={Math.round(result.takeHome)} /></DataValue>
                    </p>
                    <p class="mt-1.5 text-sm text-[var(--stor-muted-text)]">
                        <span class="font-medium tabular-nums text-[var(--stor-ink)]"><DataValue>{money(result.netPerDay)}</DataValue></span>
                        per working day · keep
                        <span class="font-medium tabular-nums text-[var(--stor-ink)]"><DataValue>{formatNumber(keepPerHundred, 1)}</DataValue> Kč</span>
                        of every 100 Kč
                    </p>
                </div>

                <div class="flex flex-col items-end gap-2">
                    {#if draft.status === "saving"}
                        <span class="text-xs font-medium text-[var(--stor-muted-text)]" role="status" aria-live="polite">Saving…</span>
                    {:else if draft.status === "error"}
                        <span class="text-xs font-medium text-[var(--stor-negative)]" role="status" aria-live="polite">Not saved</span>
                    {:else if recentlySaved}
                        <span class="text-xs font-medium text-[var(--stor-positive)]" role="status" aria-live="polite">Saved</span>
                    {/if}
                    <div class="md:hidden">
                        <SegmentedControl
                            label="Breakdown period"
                            size="sm"
                            value={period}
                            options={[{ value: "month", label: "Month" }, { value: "year", label: "Year" }]}
                            onChange={selectPeriod}
                        />
                    </div>
                </div>
            </div>

            {#if cap.overBy > 0}
                <Notice tone="negative" role="alert" class="mt-4" title="Over the 2 000 000 Kč flat-rate cap">
                    Annual revenue (<DataValue>{money(cap.annualRevenue)}</DataValue>) exceeds the flat-rate allowance cap by
                    <strong class="font-semibold tabular-nums"><DataValue>{money(cap.overBy)}</DataValue></strong>.
                </Notice>
            {:else if cap.tone === "warning"}
                <Notice tone="warning" role="status" class="mt-4">
                    At <strong class="font-semibold tabular-nums">{formatNumber(cap.ratio * 100, 0)} %</strong> of the 2 000 000 Kč flat-rate cap
                    — <span class="tabular-nums"><DataValue>{money(cap.remaining)}</DataValue></span> annual headroom remaining.
                </Notice>
            {/if}
        </section>

        <!-- Interactive controls well -->
        <fieldset class="stor-calc-well p-4 sm:p-5" disabled={!draft.ready}>
            <legend class="sr-only">Monthly inputs</legend>
            <div class="grid gap-5 sm:grid-cols-2">
                <Field label="Working days per month" htmlFor="mdCount">
                    <div class="flex items-center gap-2">
                        <button
                            type="button"
                            class="stor-calc-stepper-btn"
                            aria-label="Decrease working days"
                            disabled={!draft.ready || draft.values.mdCount <= 0}
                            onclick={() => nudgeDays(-1)}
                        >
                            <IconMinus class="h-4 w-4" />
                        </button>
                        <div class="relative flex-1">
                            <Input
                                id="mdCount"
                                name="mdCount"
                                type="number"
                                inputmode="decimal"
                                min="0"
                                step="0.5"
                                class="pr-14 tabular-nums"
                                bind:value={draft.values.mdCount}
                                oninput={() => draft.changed()}
                                onblur={() => draft.flush()}
                            />
                            <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-[var(--stor-muted-text)]">days</span>
                        </div>
                        <button
                            type="button"
                            class="stor-calc-stepper-btn"
                            aria-label="Increase working days"
                            disabled={!draft.ready}
                            onclick={() => nudgeDays(1)}
                        >
                            <IconPlus class="h-4 w-4" />
                        </button>
                    </div>
                    <ChoiceChips
                        class="mt-2.5"
                        label="Workday presets"
                        options={dayPresets}
                        value={draft.values.mdCount}
                        onChange={(value) => setDays(value)}
                    />
                </Field>

                <Field label="Day rate" htmlFor="mdRate">
                    <div class="relative">
                        <Input
                            id="mdRate"
                            name="mdRate"
                            type="number"
                            inputmode="decimal"
                            min="0"
                            step="100"
                            class="pr-12 tabular-nums"
                            bind:value={draft.values.mdRate}
                            oninput={() => draft.changed()}
                            onblur={() => draft.flush()}
                        />
                        <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-[var(--stor-muted-text)]">Kč</span>
                    </div>
                    <div class="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Adjust day rate">
                        {#each rateNudges as delta (delta)}
                            <button
                                type="button"
                                class="stor-calc-nudge"
                                disabled={!draft.ready || (delta < 0 && draft.values.mdRate <= 0)}
                                onclick={() => nudgeRate(delta)}
                            >
                                {nudgeLabel(delta)}
                            </button>
                        {/each}
                    </div>
                </Field>
            </div>

            {#if draft.error}
                <Notice tone="negative" role="alert" class="mt-4">{draft.error}</Notice>
            {/if}
        </fieldset>

        <!-- Hover-linked stacked revenue split + side-by-side breakdown -->
        <section aria-label="Revenue breakdown" class="space-y-4">
            <div
                class="stor-calc-bar"
                role="img"
                aria-label={`Revenue split: ${result.shares.map((item) => `${item.label} ${percent(item.share)}`).join(", ")}`}
                onmouseleave={() => (activeShare = null)}
            >
                {#each result.shares as item (item.id)}
                    {#if item.share > 0}
                        <button
                            type="button"
                            class="stor-calc-bar-seg"
                            style={`width:${item.share * 100}%;background:var(${shareColors[item.id]})`}
                            data-active={activeShare === item.id ? "" : undefined}
                            data-dimmed={activeShare !== null && activeShare !== item.id ? "" : undefined}
                            aria-label={`${item.label}: ${money(item.monthly)} per month (${percent(item.share)})`}
                            onmouseenter={() => (activeShare = item.id)}
                            onfocus={() => (activeShare = item.id)}
                            onblur={() => (activeShare = null)}
                        ></button>
                    {/if}
                {/each}
            </div>

            <div>
                <div class="hidden grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_4.25rem] items-center gap-3 px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--stor-muted-text)] md:grid">
                    <span>Breakdown</span>
                    <span class="text-right">Monthly</span>
                    <span class="text-right">Yearly</span>
                    <span class="text-right">Share</span>
                </div>
                <ul class="divide-y divide-[color-mix(in_srgb,var(--stor-border)_65%,transparent)]" onmouseleave={() => (activeShare = null)}>
                    {#each result.shares as item (item.id)}
                        <li
                            class="stor-calc-row grid grid-cols-[minmax(0,1fr)_auto_3.75rem] items-center gap-3 px-2.5 py-2.5 text-sm md:grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_4.25rem]"
                            data-active={activeShare === item.id ? "" : undefined}
                            data-dimmed={activeShare !== null && activeShare !== item.id ? "" : undefined}
                            onmouseenter={() => (activeShare = item.id)}
                        >
                            <span class="flex min-w-0 items-center gap-2.5 text-[var(--stor-ink)]">
                                <span class="h-2.5 w-2.5 shrink-0 rounded-full" style={`background:var(${shareColors[item.id]})`}></span>
                                <span class="truncate font-medium">{item.label}</span>
                            </span>
                            <span class="text-right font-semibold tabular-nums text-[var(--stor-ink)] md:hidden">
                                <DataValue>{money(item.monthly * mobileScale)}</DataValue>
                            </span>
                            <span class="hidden text-right font-semibold tabular-nums text-[var(--stor-ink)] md:block">
                                <DataValue>{money(item.monthly)}</DataValue>
                            </span>
                            <span class="hidden text-right font-medium tabular-nums text-[var(--stor-muted-text)] md:block">
                                <DataValue>{money(item.monthly * 12)}</DataValue>
                            </span>
                            <span class="text-right text-xs tabular-nums text-[var(--stor-muted-text)]">
                                <DataValue>{percent(item.share)}</DataValue>
                            </span>
                        </li>
                    {/each}
                </ul>
            </div>

            <dl class="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                <div class="stor-calc-metric">
                    <dt class="stor-metric-label">Revenue</dt>
                    <dd class="mt-0.5 text-base font-semibold tabular-nums text-[var(--stor-ink)]">
                        <span class="md:hidden"><DataValue>{money(result.monthlyRevenue * mobileScale)}</DataValue></span>
                        <span class="hidden md:inline"><DataValue>{money(result.monthlyRevenue)}</DataValue></span>
                    </dd>
                    <dd class="hidden text-xs tabular-nums text-[var(--stor-muted-text)] md:block">
                        <DataValue>{money(result.annualRevenue)}</DataValue> / yr
                    </dd>
                </div>
                <div class="stor-calc-metric">
                    <dt class="stor-metric-label">Total deductions</dt>
                    <dd class="mt-0.5 text-base font-semibold tabular-nums text-[var(--stor-ink)]">
                        <span class="md:hidden"><DataValue>{money(result.deductions * mobileScale)}</DataValue></span>
                        <span class="hidden md:inline"><DataValue>{money(result.deductions)}</DataValue></span>
                    </dd>
                    <dd class="hidden text-xs tabular-nums text-[var(--stor-muted-text)] md:block">
                        <DataValue>{money(result.annualDeductions)}</DataValue> / yr
                    </dd>
                </div>
                <div class="stor-calc-metric col-span-2 sm:col-span-1">
                    <dt class="stor-metric-label">Effective tax rate</dt>
                    <dd class="mt-0.5 text-base font-semibold tabular-nums text-[var(--stor-ink)]">
                        <DataValue>{percent(result.effectiveRate)}</DataValue>
                    </dd>
                    <dd class="text-xs tabular-nums text-[var(--stor-muted-text)]">
                        <DataValue>{money(result.annualTakeHome)}</DataValue> net / yr
                    </dd>
                </div>
            </dl>
        </section>
    </div>
</div>
