import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({ extend: { classGroups: { rounded: [{ rounded: ["control", "card", "frame"] }], shadow: [{ shadow: ["soft", "lift"] }] } } });
export const cn = (...inputs: ClassValue[]) => merge(clsx(inputs));
