<script lang="ts">
    import {
        Badge,
        Button,
        ChoiceChips,
        DatePicker,
        Field,
        Input,
        Notice,
        SegmentedControl,
        Switch,
    } from "@hearthlog/sdk/ui";
    import { format, isWeekend, parseISO } from "date-fns";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { appClock, notify } from "@hearthlog/sdk/runtime";
    import { toLocalDateString } from "@hearthlog/czech";
    import { formatNumber } from "@hearthlog/sdk/format";
    import IconCalendarArrowRight from "~icons/mdi/calendar-arrow-right";
    import IconCheck from "~icons/mdi/check";
    import IconCopy from "~icons/mdi/content-copy";
    import IconSwap from "~icons/mdi/swap-horizontal";
    import {
        DATE_AMOUNT_DEFAULT,
        DATE_AMOUNT_MAX,
        DATE_AMOUNT_PRESETS,
        DATE_MODES,
        DATE_UNITS,
        czechHolidayName,
        dateDifference,
        nearestWorkingDay,
        parseDateInput,
        parseDateMode,
        parseDateUnit,
        shiftDate,
        validateDateAmount,
        type DateMode,
        type DateUnit,
    } from "../dates.js";

    let {
        mode = $bindable<DateMode>("add"),
        start = $bindable(""),
        end = $bindable(""),
        amount = $bindable<number | null>(DATE_AMOUNT_DEFAULT),
        unit = $bindable<DateUnit>("days"),
        includeEnd = $bindable(false),
        onSummaryChange,
    }: {
        mode?: DateMode;
        start?: string;
        end?: string;
        amount?: number | null;
        unit?: DateUnit;
        includeEnd?: boolean;
        onSummaryChange?: (summary: { label: string; value: string }) => void;
    } = $props();

    const today = toLocalDateString(appClock.now());

    // Hydrate from URL query params once on mount so shared links & reloads preserve state.
    let hydrated = false;
    $effect(() => {
        if (hydrated) return;
        hydrated = true;
        const params = page.url.searchParams;
        mode = parseDateMode(params.get("mode"));
        const urlStart = params.get("start");
        start = urlStart && parseDateInput(urlStart) ? urlStart : today;
        const urlEnd = params.get("end");
        end = urlEnd && parseDateInput(urlEnd) ? urlEnd : today;
        const urlAmount = params.get("amount");
        if (urlAmount !== null && urlAmount !== "") {
            const parsed = Number(urlAmount);
            amount = validateDateAmount(parsed) === null ? parsed : DATE_AMOUNT_DEFAULT;
        } else {
            amount = DATE_AMOUNT_DEFAULT;
        }
        unit = parseDateUnit(params.get("unit"));
        includeEnd = params.get("includeEnd") === "1";
    });

    function syncUrl(): void {
        if (!hydrated || typeof window === "undefined") return;
        const url = new URL(window.location.href);
        if (mode === "add") url.searchParams.delete("mode"); else url.searchParams.set("mode", mode);
        if (!start || start === today) url.searchParams.delete("start"); else url.searchParams.set("start", start);
        if (mode !== "difference" || !end || end === today) url.searchParams.delete("end"); else url.searchParams.set("end", end);
        if (mode === "difference" || amount === DATE_AMOUNT_DEFAULT || amount === null) url.searchParams.delete("amount");
        else url.searchParams.set("amount", String(amount));
        if (mode === "difference" || unit === "days") url.searchParams.delete("unit"); else url.searchParams.set("unit", unit);
        if (mode !== "difference" || !includeEnd) url.searchParams.delete("includeEnd"); else url.searchParams.set("includeEnd", "1");
        const next = `${url.pathname}${url.search}${url.hash}`;
        const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        if (next !== current) void goto(url, { shallow: true, replace: true, state: page.state });
    }

    $effect(() => {
        void mode; void start; void end; void amount; void unit; void includeEnd;
        const timer = setTimeout(syncUrl, 150);
        return () => clearTimeout(timer);
    });

    const startDate = $derived(parseDateInput(start));
    const endDate = $derived(parseDateInput(end));
    const error = $derived(
        !startDate
            ? "Enter a start date."
            : mode === "difference"
                ? endDate ? null : "Enter an end date."
                : validateDateAmount(amount),
    );
    const shifted = $derived(
        !error && startDate && mode !== "difference"
            ? shiftDate(startDate, amount as number, unit, mode === "subtract" ? -1 : 1)
            : null,
    );
    const difference = $derived(
        !error && startDate && endDate && mode === "difference"
            ? dateDifference(startDate, endDate, includeEnd)
            : null,
    );

    const holidayOnResult = $derived(shifted ? czechHolidayName(shifted) : null);
    const weekendOnResult = $derived(shifted ? isWeekend(shifted) : false);
    const nearby = $derived(
        shifted && (weekendOnResult || holidayOnResult)
            ? [nearestWorkingDay(shifted, -1), nearestWorkingDay(shifted, 1)]
            : null,
    );

    const modeOptions = DATE_MODES.map((item) => ({ value: item.id, label: item.label }));
    const amountPresetOptions = DATE_AMOUNT_PRESETS.map((value) => ({ value, label: String(value) }));

    $effect(() => {
        if (!onSummaryChange) return;
        if (mode === "difference") {
            onSummaryChange({
                label: "Working days",
                value: difference ? `${formatNumber(difference.workingDays)}d` : "—",
            });
        } else {
            onSummaryChange({
                label: "Result",
                value: shifted ? format(shifted, "d MMM yyyy") : "—",
            });
        }
    });

    let copied = $state(false);
    async function copyResult(): Promise<void> {
        const text = mode === "difference"
            ? difference
                ? `${formatNumber(difference.days)} days (${formatNumber(difference.workingDays)} working days)`
                : ""
            : shifted
                ? `${format(shifted, "EEEE, d MMMM yyyy")} (${toLocalDateString(shifted)})`
                : "";
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            copied = true;
            setTimeout(() => (copied = false), 1500);
        } catch {
            notify.error("Could not copy to clipboard");
        }
    }

    function resetToday(): void {
        start = today;
        if (mode === "difference") end = today;
    }

    function swapDates(): void {
        const nextStart = end;
        end = start;
        start = nextStart;
    }

    function useDateAsStart(date: Date): void {
        start = toLocalDateString(date);
    }

    const canCopy = $derived(mode === "difference" ? Boolean(difference) : Boolean(shifted));
    const isAtToday = $derived(mode === "difference" ? start === today && end === today : start === today);
</script>

<div class="stor-calc-scroll px-4 py-5 sm:px-7 sm:py-6">
    <div class="mx-auto max-w-4xl space-y-6">
        <!-- Toolbar: mode switch + quiet utilities -->
        <div class="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
                label="Calculation mode"
                options={modeOptions}
                value={mode}
                onChange={(next) => (mode = next)}
            />
            <div class="flex items-center gap-2">
                {#if !isAtToday}
                    <Button variant="ghost" size="sm" onclick={resetToday}>Today</Button>
                {/if}
                <Button variant="secondary" size="sm" disabled={!canCopy} onclick={copyResult}>
                    {#if copied}
                        <IconCheck class="h-4 w-4 text-[var(--stor-positive)]" />Copied
                    {:else}
                        <IconCopy class="h-4 w-4" />Copy
                    {/if}
                </Button>
            </div>
        </div>

        <!-- Live result hero (above inputs for immediate mobile clarity) -->
        <section aria-label="Calculation result">
            {#if mode === "difference"}
                <p class="stor-section-title">Span between dates</p>
                <div class="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div class="stor-calc-metric">
                        <p class="stor-metric-label">Calendar days</p>
                        <p class="stor-calc-hero mt-0.5 text-[var(--stor-ink)]">
                            {difference ? formatNumber(difference.days) : "—"}
                        </p>
                    </div>
                    <div class="stor-calc-metric">
                        <p class="stor-metric-label">Working days</p>
                        <p class="stor-calc-hero mt-0.5 text-[var(--stor-accent-text)]">
                            {difference ? formatNumber(difference.workingDays) : "—"}
                        </p>
                    </div>
                    <div class="stor-calc-metric col-span-2 sm:col-span-1">
                        <p class="stor-metric-label">Non-working</p>
                        <p class="mt-1 text-lg font-semibold tabular-nums text-[var(--stor-ink)]">
                            {difference ? formatNumber(difference.weekendDays + difference.weekdayHolidayCount) : "—"}
                        </p>
                        {#if difference}
                            <p class="text-xs tabular-nums text-[var(--stor-muted-text)]">
                                {formatNumber(difference.weekendDays)} weekend · {formatNumber(difference.weekdayHolidayCount)} weekday {difference.weekdayHolidayCount === 1 ? "holiday" : "holidays"}
                            </p>
                        {/if}
                    </div>
                </div>

                {#if difference && difference.holidays.length > 0}
                    <div class="mt-4">
                        <p class="text-xs font-medium text-[var(--stor-muted-text)]">
                            Czech public {difference.holidays.length === 1 ? "holiday" : "holidays"} in this span
                        </p>
                        <ul class="mt-2 flex flex-wrap gap-1.5">
                            {#each difference.holidays as holiday (holiday.date)}
                                <li class="inline-flex items-center gap-1.5 rounded-full bg-[var(--stor-surface-muted)] px-3 py-1 text-xs text-[var(--stor-ink)]">
                                    <span class="font-semibold tabular-nums">{format(parseISO(holiday.date), "d MMM")}</span>
                                    <span class="text-[var(--stor-muted-text)]">{holiday.name}</span>
                                    {#if holiday.weekend}
                                        <span class="text-[11px] text-[var(--stor-muted-text)]">(wknd)</span>
                                    {/if}
                                </li>
                            {/each}
                        </ul>
                    </div>
                {/if}
            {:else}
                <p class="stor-section-title">Resulting date</p>
                <div class="mt-1 flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                        <p class="stor-calc-date-hero text-[var(--stor-ink)]">
                            {shifted ? format(shifted, "EEEE, d MMMM yyyy") : "—"}
                        </p>
                        {#if shifted}
                            <p class="mt-1 text-xs tabular-nums text-[var(--stor-muted-text)]">
                                ISO {toLocalDateString(shifted)} · Week {format(shifted, "I")}
                            </p>
                        {/if}
                    </div>
                    {#if shifted}
                        <Button variant="ghost" size="sm" onclick={() => useDateAsStart(shifted)}>
                            <IconCalendarArrowRight class="h-4 w-4" />Use as start date
                        </Button>
                    {/if}
                </div>

                {#if holidayOnResult || weekendOnResult}
                    <div class="mt-3 flex flex-wrap items-center gap-2">
                        {#if holidayOnResult}
                            <Badge variant="warning">Czech holiday · {holidayOnResult}</Badge>
                        {/if}
                        {#if weekendOnResult}
                            <Badge variant="warning">Weekend</Badge>
                        {/if}
                    </div>
                {/if}

                {#if nearby}
                    <div class="mt-3 flex flex-wrap items-center gap-2 text-sm text-[var(--stor-muted-text)]">
                        <span>Nearest working days:</span>
                        <button
                            type="button"
                            class="stor-calc-nudge"
                            onclick={() => useDateAsStart(nearby[0])}
                        >
                            {format(nearby[0], "EEE d MMM")} (before)
                        </button>
                        <button
                            type="button"
                            class="stor-calc-nudge"
                            onclick={() => useDateAsStart(nearby[1])}
                        >
                            {format(nearby[1], "EEE d MMM")} (after)
                        </button>
                    </div>
                {/if}
            {/if}
        </section>

        <!-- Controls well -->
        <section class="stor-calc-well p-4 sm:p-5" aria-label="Date inputs">
            {#if mode === "difference"}
                <div class="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                    <Field label="Start date" htmlFor="date-start">
                        <DatePicker id="date-start" bind:value={start} clearable={false} placeholder="Choose start date" />
                    </Field>
                    <button
                        type="button"
                        class="stor-calc-stepper-btn justify-self-center"
                        aria-label="Swap start and end dates"
                        title="Swap dates"
                        onclick={swapDates}
                    >
                        <IconSwap class="h-4 w-4" />
                    </button>
                    <Field label="End date" htmlFor="date-end">
                        <DatePicker id="date-end" bind:value={end} clearable={false} placeholder="Choose end date" />
                    </Field>
                </div>
                <div class="mt-4 flex items-center justify-between gap-3 pt-3 shadow-[inset_0_1px_0_color-mix(in_srgb,var(--stor-border)_70%,transparent)]">
                    <div>
                        <p class="text-sm font-medium text-[var(--stor-ink)]">Include end date</p>
                        <p class="text-xs text-[var(--stor-muted-text)]">Count both the first and final day in the span.</p>
                    </div>
                    <Switch
                        checked={includeEnd}
                        label="Include end date"
                        onCheckedChange={(checked) => (includeEnd = checked)}
                    />
                </div>
            {:else}
                <div class="space-y-5">
                    <div class="grid gap-4 sm:grid-cols-2">
                        <Field label="Start date" htmlFor="date-start">
                            <DatePicker id="date-start" bind:value={start} clearable={false} placeholder="Choose start date" />
                        </Field>
                        <Field label="Amount" htmlFor="date-amount">
                            <Input
                                id="date-amount"
                                name="amount"
                                type="number"
                                inputmode="numeric"
                                min="0"
                                max={DATE_AMOUNT_MAX}
                                step="1"
                                class="tabular-nums"
                                bind:value={amount}
                            />
                            <ChoiceChips
                                class="mt-2.5"
                                label="Amount presets"
                                options={amountPresetOptions}
                                value={amount}
                                onChange={(value) => (amount = value)}
                            />
                        </Field>
                    </div>

                    <Field label="Unit">
                        <ChoiceChips
                            label="Time unit"
                            options={DATE_UNITS}
                            value={unit}
                            onChange={(value) => (unit = value)}
                        />
                    </Field>
                </div>
            {/if}

            {#if error}
                <Notice tone="negative" role="alert" class="mt-4">{error}</Notice>
            {/if}
        </section>
    </div>
</div>
