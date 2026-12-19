import { error } from '@sveltejs/kit';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions } from './$types';

export const actions: Actions = {
	/** Moves a tool from the wishlist to the garage. */
	got: async ({ request, params }) => {
		const id = (await request.formData()).get('id');
		await changeVehicle(params.slug, (file) => {
			const tool = file.tools.find((t) => t.id === id);
			if (!tool) error(404, 'Tool not found');
			tool.owned = true;
		});
	}
};
