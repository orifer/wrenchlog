<script lang="ts">
	/** A form's result: an error in the overdue colours, or a quiet confirmation. */
	let { error, success }: { error?: string | null; success?: string | null } = $props();
</script>

{#if error}
	<p class="message error" role="alert">{error}</p>
{:else if success}
	<p class="message success" role="status">{success}</p>
{/if}

<style>
	.message {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
	}

	.error {
		background: var(--overdue-bg);
		color: var(--overdue-ink);
		border: 1px solid var(--overdue-line);
	}

	.success {
		background: var(--surface);
		border: 1px solid var(--line);
	}
</style>
