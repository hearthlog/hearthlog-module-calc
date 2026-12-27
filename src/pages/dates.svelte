<script lang="ts">
    import { format, parseISO } from "date-fns";
    import { HeaderGlance, PageHeader, PageSheet } from "@hearthlog/sdk/ui";
    import { appClock, tenant } from "@hearthlog/sdk/runtime";
    import { toLocalDateString } from "@hearthlog/czech";
    import DateCalculator from "../components/DateCalculator.svelte";
    import {
        DATE_AMOUNT_DEFAULT,
        upcomingCzechHolidays,
        type DateMode,
        type DateUnit,
    } from "../dates.js";

    const now = appClock.now();
    const today = toLocalDateString(now);
    const upcoming = upcomingCzechHolidays(now, 6);
    const nextHoliday = upcoming[0] ?? null;

    let glanceOpen = $state(false);
    let mode = $state<DateMode>("add");
    let start = $state(today);
    let end = $state(today);
    let amount = $state<number | null>(DATE_AMOUNT_DEFAULT);
    let unit = $state<DateUnit>("days");
    let includeEnd = $state(false);
    let phoneSummary = $state({ label: "Result", value: "—" });

    function pickHoliday(date: string): void {
        if (mode === "difference") end = date;
        else start = date;
        glanceOpen = false;
    }
</script>

<svelte:head><title>Dates | Calculator | {tenant.title}</title></svelte:head>

<div class="stor-sheet-page">
    <PageHeader title="Calculator" class="stor-module-header max-md:sr-only">
        <HeaderGlance
            bind:open={glanceOpen}
            testId="dates-holidays-glance"
            title="Upcoming Czech public holidays"
            label="Next holiday"
            value={nextHoliday ? format(parseISO(nextHoliday.date), "d MMM") : "—"}
            unit={nextHoliday ? nextHoliday.name : ""}
            phoneLabel={phoneSummary.label}
            phoneValue={phoneSummary.value}
            width="380px"
        >
            <div class="space-y-2 text-sm">
                <p class="text-xs text-[var(--stor-muted-text)]">
                    Select a holiday to load it as the {mode === "difference" ? "end" : "start"} date.
                </p>
                <ul class="space-y-1">
                    {#each upcoming as holiday (holiday.date)}
                        <li>
                            <button
                                type="button"
                                class="stor-calc-holiday-row flex w-full items-center justify-between gap-3 px-2.5 py-2 text-left"
                                onclick={() => pickHoliday(holiday.date)}
                            >
                                <span class="min-w-0">
                                    <span class="block truncate font-medium text-[var(--stor-ink)]">{holiday.name}</span>
                                    <span class="block text-xs text-[var(--stor-muted-text)]">
                                        {format(parseISO(holiday.date), "EEE, d MMM yyyy")}
                                        {#if holiday.weekend} · weekend{/if}
                                    </span>
                                </span>
                                <span class="shrink-0 text-xs font-semibold tabular-nums text-[var(--stor-accent-text)]">
                                    {holiday.daysAway === 0 ? "Today" : holiday.daysAway === 1 ? "Tomorrow" : `in ${holiday.daysAway}d`}
                                </span>
                            </button>
                        </li>
                    {/each}
                </ul>
            </div>
        </HeaderGlance>
    </PageHeader>

    <PageSheet label="Date calculator">
        <DateCalculator
            bind:mode
            bind:start
            bind:end
            bind:amount
            bind:unit
            bind:includeEnd
            onSummaryChange={(summary) => (phoneSummary = summary)}
        />
    </PageSheet>
</div>
