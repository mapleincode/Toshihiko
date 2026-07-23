/**
 * Toshihiko - Integer field type
 */

import { BaseType } from "../types";

const Integer: BaseType<number> = {
    name: "Integer",
    needQuotes: false,
    defaultValue: 0,

    /**
     * Restore parsed value to database format
     */
    restore(parsed: unknown): number {
        return parseInt(parsed as string, 10);
    },

    /**
     * Parse original database value
     */
    parse(orig: unknown): number {
        return parseInt(orig as string, 10);
    },

    /**
     * Check equality
     */
    equal(a: unknown, b: unknown): boolean {
        if (a === b) {
            return true;
        }
        return parseInt(a as string, 10) === parseInt(b as string, 10);
    },
};

export default Integer;
