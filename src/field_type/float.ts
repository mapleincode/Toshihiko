/**
 * Toshihiko - Float field type
 */

import { BaseType } from "../types";

const Float: BaseType<number> = {
    name: "Float",
    needQuotes: false,
    defaultValue: 0.0,

    /**
     * Restore parsed value to database format
     */
    restore(parsed: unknown): number {
        return parseFloat(parsed as string);
    },

    /**
     * Parse original database value
     */
    parse(orig: unknown): number {
        return parseFloat(orig as string);
    },

    /**
     * Check equality
     */
    equal(a: unknown, b: unknown): boolean {
        if (a === b) {
            return true;
        }
        return parseFloat(a as string) === parseFloat(b as string);
    },
};

export default Float;
