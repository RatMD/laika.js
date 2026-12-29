import {
    type DefineComponent,
    type SlotsType,
    type VNodeChild,
    defineComponent,
    h,
    Teleport,
    onBeforeUnmount,
    ref,
    watch,
} from "vue";
import { createHeadLayer } from "../head";
import { usePayload } from "../app";

export interface HeadProps {
    /**
     * Usable to force a soft head-reset, instead of using :key.
     */
    watchKey?: string | number;
}

export interface HeadSlots {
    /**
     * The desired content to teleport between <head>.
     * @returns 
     */
    default?: () => VNodeChild;
}

export const Head: DefineComponent<
    HeadProps,
    {}, {}, {}, {}, {}, {}, {}, string, any, any,
    HeadSlots
> = defineComponent({
    /**
     * Internal Name
     */
    name: "LaikaHead",
    
    /**
     * Component Properties
     */
    props: {
        watchKey: {
            type: [String, Number],
            required: false
        },
    },

    /**
     * Component Slots
     */
    slots: Object as SlotsType<{
        default: () => VNodeChild,
    }>,

    /**
     * Keep the document head in sync with the current page.
     * @param props
     * @param param
     * @returns
     */
    setup(props, { slots }) {
        const layer = createHeadLayer();
        onBeforeUnmount(layer.dispose);
        const payload = usePayload();
        const revision = ref<number>(0);
        const getUniqueKey = () => {
            return props.watchKey ?? payload.page.value.id ?? payload.page.value.url ?? null;
        };
        
        // Watch key to observer changes
        watch(() => getUniqueKey(), () => {
            revision.value++;
        });

        // Render
        return () => {
            const children = slots.default?.();
            if (!children) {
                return null;
            } else {
                return h(
                    Teleport,
                    { to: layer.target, key: `${String(getUniqueKey())}:${revision.value}` },
                    children as any
                );
            }
        };
    }
});
