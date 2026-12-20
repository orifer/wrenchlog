/** What the importers say about files that aren't a Wrenchlog file, on the server and in the browser. */

export const NOT_JSON = "This isn't a Wrenchlog file: it can't be read as JSON.";

/** Zip files start with "PK", such as the one Download everything makes. */
export const A_ZIP =
	"This is a zip file, such as Download everything makes. Unzip it first, then import each vehicle's file from its vehicles folder.";

/**
 * A quick look at a file's first bytes before it's sent: a Wrenchlog file is
 * JSON, so it starts with "{". Returns the message for one that can't be.
 */
export function notAWrenchlogFile(head: Uint8Array): string | undefined {
	let i = 0;
	// A byte order mark, then spaces and line breaks, may come first.
	if (head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) i = 3;
	while (i < head.length && [0x20, 0x09, 0x0a, 0x0d].includes(head[i])) i++;
	if (i >= head.length || head[i] === 0x7b) return undefined;
	return head[i] === 0x50 && head[i + 1] === 0x4b ? A_ZIP : NOT_JSON;
}
