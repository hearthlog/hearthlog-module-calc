<script lang="ts">
    import { PageHeader } from "@hearthlog/sdk/ui";
    import type { Snippet } from "svelte";
    import type { CalculatorId } from "../calculators.js";

    // PageHeader draws the calculators (Income, Dates) from the manifest, like every module's pages.
    let { children }: { active?: CalculatorId; children?: Snippet } = $props();
</script>

<PageHeader title="Calculator" class="max-md:sr-only" sticky>
    {@render children?.()}
</PageHeader>
