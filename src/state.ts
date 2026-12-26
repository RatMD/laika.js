import type { LaikaPayload } from "./types";
import { reactive, shallowRef } from "vue";

/** 
 * Shared reactive payload state used by the runtime and composables. 
 */
export const payload = shallowRef<LaikaPayload>();

/**
 * Client-side placeholders belong to the current page, even when its layout is reused. 
 */
export const placeholders = reactive(new Map<string, unknown>());
