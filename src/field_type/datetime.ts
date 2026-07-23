/**
 * Toshihiko - Datetime field type
 */

import dayjs from "dayjs";
import { BaseType } from "../types";

const Datetime: BaseType<Date> = {
    name: "Datetime",
    needQuotes: true,

    /**
     * Restore parsed value to database format
     */
    restore(parsed: unknown): string {
        return dayjs(parsed as dayjs.ConfigType).format("YYYY-MM-DD HH:mm:ss");
    },

    /**
     * Parse original database value
     */
    parse(orig: unknown): Date {
        return dayjs(orig as dayjs.ConfigType).toDate();
    },

    /**
     * Check equality
     */
    equal(a: unknown, b: unknown): boolean {
        return dayjs(a as dayjs.ConfigType).valueOf() === dayjs(b as dayjs.ConfigType).valueOf();
    },

    /**
     * Convert to JSON
     */
    toJSON(datetime: unknown): string | null {
        if (datetime === null) return null;
        let date: Date;
        if (!(datetime instanceof Date)) {
            date = dayjs(datetime as dayjs.ConfigType).toDate();
        } else {
            date = datetime;
        }
        return dayjs(date).format("YYYY-MM-DDTHH:mm:ss.SSSZ");
    },
};

export default Datetime;
