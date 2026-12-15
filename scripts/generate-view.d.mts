export type ViewManifestValue = {
    kind: 'tuple' | 'number' | 'boolean' | 'void' | 'other';
    /** The type as the checker prints it */
    type: string;
    /** Element count, for a tuple */
    length?: number;
    /** True when the function only reads the tuple */
    readonly?: boolean;
};

export type ViewManifest = Record<
    string,
    Record<string, { parameters: (ViewManifestValue & { name: string })[]; returns: ViewManifestValue }>
>;

export function generate(): { files: Map<string, string>; manifest: ViewManifest };

/** Names the generated files whose copy in src/view is out of date. */
export function findStale(files: Map<string, string>): string[];
