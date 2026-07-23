/**
 * Toshihiko - String field type
 */

import { BaseType } from "../types";

const Str: BaseType<string> = {
    name: "String",
    needQuotes: true,
    defaultValue: "",

    /**
     * Restore parsed value to database format
     */
    restore(parsed: unknown): string {
        if (undefined === parsed || null === parsed) {
            return "";
        }
        return (parsed as { toString(): string }).toString();
    },

    /**
     * Parse original database value
     */
    parse(orig: unknown): string {
        if (undefined === orig || null === orig) {
            return "";
        }
        return (orig as { toString(): string }).toString();
    },

    /**
     * Check equality
     */
    equal(a: unknown, b: unknown): boolean {
        if (a === b) {
            return true;
        }

        try {
            return (a as { toString(): string }).toString() === (b as { toString(): string }).toString();
        } catch (e) {
            return false;
        }
    },
};

export default Str;
