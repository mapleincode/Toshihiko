/**
 * Toshihiko - Boolean field type
 */

import { BaseType } from "../types";

const _Boolean: BaseType<boolean> = {
    name: "_Boolean",
    needQuotes: false,
    defaultValue: false,

    /**
     * Restore parsed value to database format
     */
    restore(parsed: unknown): number {
        return ((parsed as number) ^ 0) & 1;
    },

    /**
     * Parse original database value
     */
    parse(orig: unknown): boolean {
        return !!orig;
    },

    /**
     * Check equality
     */
    equal(a: unknown, b: unknown): boolean {
        return !!a === !!b;
    },
};

export default _Boolean;
