/** A text field from submitted form data. Files and missing fields read as an empty string. */
export function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}
